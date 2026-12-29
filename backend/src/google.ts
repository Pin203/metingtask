import {Controller,Get,Header,NotFoundException,Post,Req,Res,UseGuards} from '@nestjs/common';
import type {Request,Response} from 'express';
import {randomBytes,createHash} from 'node:crypto';
import {CodeChallengeMethod,OAuth2Client} from 'google-auth-library';
import {Accounts,LocalOnly,cookie,options,lifetime} from './accounts';

const path='/account/google/callback';
const marker='mt_google_flow';
const random=()=>randomBytes(32).toString('hex');
const cookieOptions={httpOnly:true,path,sameSite:'lax' as const};
type Flow={nonce:string,verifier:string,browser:string,expires:number,origin:string};
export function googleEnabled(){
  return Boolean(process.env.METING_GOOGLE_ID && process.env.METING_GOOGLE_SECRET);
}

@Controller('account/google')
@UseGuards(LocalOnly)
export class GoogleController {
  constructor(private readonly accounts:Accounts){}
  private flows=new Map<string,Flow>();
  private client(origin:string){
    if(!googleEnabled())throw new NotFoundException();
    return new OAuth2Client(process.env.METING_GOOGLE_ID,process.env.METING_GOOGLE_SECRET,origin+path);
  }

  @Post('start')
  @Header('Cache-Control','no-store')
  async start(@Req() req:Request,@Res({passthrough:true}) res:Response){
    const origin='http://'+req.headers.host;
    const client=this.client(origin);
    for(const [key,flow] of this.flows)if(flow.expires<=Date.now())this.flows.delete(key);
    if(this.flows.size>=100)throw new NotFoundException();
    const {codeVerifier,codeChallenge}=await client.generateCodeVerifierAsync();
    const state=random(),browser=random(),nonce=random();
    const url=new URL(client.generateAuthUrl({scope:['openid','email'],state,
      code_challenge:codeChallenge,code_challenge_method:CodeChallengeMethod.S256}));
    url.searchParams.set('nonce',nonce);
    this.flows.set(state,{browser,origin,nonce,verifier:codeVerifier,expires:Date.now()+300000});
    res.cookie(marker,browser,{...cookieOptions,maxAge:300000});
    return {url:url.href};
  }

  @Get('callback')
  async callback(@Req() req:Request,@Res() res:Response){
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    const fail=()=>res.redirect(303,'/?login=failed');
    const {state,code}=req.query;
    if(typeof state!=='string'||typeof code!=='string'||!code)return fail();
    const flow=this.flows.get(state);
    const browser=req.headers.cookie?.match(/(?:^|;\s*)mt_google_flow=([a-f0-9]{64})(?:;|$)/)?.[1];
    if(!flow || flow.browser!==browser || flow.origin!=='http://'+req.headers.host || flow.expires<=Date.now())return fail();
    this.flows.delete(state);
    res.clearCookie(marker,cookieOptions);
    try{
      const client=this.client(flow.origin);
      const {tokens}=await client.getToken({code,codeVerifier:flow.verifier});
      if(!tokens.id_token)return fail();
      const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:process.env.METING_GOOGLE_ID});
      const claims=ticket.getPayload();
      if(!claims || !('nonce' in claims) || claims.nonce!==flow.nonce ||
         !claims.sub || !claims.email || claims.email_verified!==true)return fail();
      const email=claims.email.toLowerCase();
      const token=random(),digest=createHash('sha256').update(token).digest();
      // Only a previously bound Google subject may sign into an existing account.
      const result=await this.accounts.db.query(`
        WITH owner AS (
          INSERT INTO meting.accounts(email,password_hash,google_subject,verified_at)
          VALUES($1,'google-only',$2,now())
          ON CONFLICT(google_subject) DO UPDATE SET google_subject=excluded.google_subject
          WHERE meting.accounts.email=excluded.email RETURNING id
        )
        INSERT INTO meting.sessions(digest,account_id,expires_at)
        SELECT $3,id,now()+interval '12 hours' FROM owner`,[email,claims.sub,digest]);
      if(!result.rowCount)return fail();
      res.cookie(cookie,token,{...options,maxAge:lifetime});
      return res.redirect(303,'/');
    }catch{return fail()}
  }
}
