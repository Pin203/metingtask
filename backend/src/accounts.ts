import {
  BadRequestException, Body, Controller, ForbiddenException, Get, Header, HttpException,
  Injectable, NotFoundException, OnModuleDestroy, Post, Req, Res, UnauthorizedException,
  UseGuards, CanActivate, ExecutionContext, ServiceUnavailableException,
} from '@nestjs/common';
import type {Request, Response} from 'express';
import {createHash, randomBytes, scrypt, timingSafeEqual} from 'node:crypto';
import {Pool} from 'pg';

export const cookie = 'mt_local_session';
export const options = {httpOnly:true, sameSite:'strict' as const, path:'/account'};
export const lifetime = 12*60*60*1000;
const digest = (value:string)=>createHash('sha256').update(value).digest();
function readSession(req:Request){
  const token=req.headers.cookie?.match(/(?:^|;\s*)mt_local_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!token)throw new UnauthorizedException();
  return digest(token);
}
export function derive(password:string,salt:string){
  return new Promise<Buffer>((resolve,reject)=>{
    scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024},
      (err,key)=>err?reject(err):resolve(key));
  });
}

// Local pilot only. Do not expose through a public reverse proxy.
@Injectable()
export class LocalOnly implements CanActivate {
  canActivate(context:ExecutionContext){
    const req=context.switchToHttp().getRequest<Request>();
    const host=req.headers.host;
    if(!process.env.METING_DATABASE_URL || process.env.METING_LOCAL_ACCOUNTS!=='1' ||
       process.env.NODE_ENV==='production' || req.socket.remoteAddress!=='127.0.0.1' ||
       !host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host))throw new NotFoundException();
    if(req.method!=='GET' && (req.headers.origin!=='http://'+host || !req.is('application/json')))
      throw new ForbiddenException();
    return true;
  }
}

@Injectable()
export class Accounts implements OnModuleDestroy {
  readonly db=new Pool({connectionString:process.env.METING_DATABASE_URL,max:4,connectionTimeoutMillis:3000});
  constructor(){
    this.db.on('error',()=>console.error('Account database disconnected'));
  }
  async owner(req:Request){
    const {rows}=await this.db.query(
      'SELECT a.id,a.email FROM meting.sessions s JOIN meting.accounts a ON a.id=s.account_id WHERE digest=$1 AND expires_at>now()',
      [readSession(req)]);
    if(!rows.length)throw new UnauthorizedException();
    return rows[0] as {id:string;email:string};
  }
  async onModuleDestroy(){await this.db.end()}
}

@Controller('account')
@UseGuards(LocalOnly)
export class AccountController {
  constructor(private readonly accounts:Accounts){}
  private attempts:number[]=[];
  private busy=0;

  @Get('me')
  @Header('Cache-Control','no-store')
  async me(@Req() req:Request){
    try{return {email:(await this.accounts.owner(req)).email,google:Boolean(process.env.METING_GOOGLE_ID && process.env.METING_GOOGLE_SECRET)}}
    catch(error){if(error instanceof UnauthorizedException)return {email:null,google:Boolean(process.env.METING_GOOGLE_ID && process.env.METING_GOOGLE_SECRET)};throw error}
  }

  @Post('session')
  @Header('Cache-Control','no-store')
  async login(@Body() data:Record<string,unknown>,@Res({passthrough:true}) res:Response){
    const email=typeof data?.email==='string'?data.email.trim().toLowerCase():'';
    const password=data?.password;
    if(email.length>254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
       typeof password!=='string' || password.length<12 || password.length>128 ||
       typeof data.register!=='boolean')throw new BadRequestException();
    this.attempts=this.attempts.filter(t=>Date.now()-t<60000);
    if(this.attempts.length>=12)throw new HttpException('Try later',429);
    if(this.busy>=2)throw new ServiceUnavailableException();
    this.attempts.push(Date.now());
    this.busy++;
    const db=this.accounts.db;
    try{
      const {rows}=await db.query('SELECT id,password_hash FROM meting.accounts WHERE email=$1',[email]);
      const existing=rows[0];
      const [salt,hash]=existing?.password_hash.split(':') ?? [randomBytes(16).toString('hex')];
      const key=await derive(password,salt);
      let id=existing?.id;
      if(data.register){
        if(existing)throw new UnauthorizedException();
        const result=await db.query('INSERT INTO meting.accounts(email,password_hash) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id',
          [email,salt+':'+key.toString('hex')]);
        id=result.rows[0]?.id;
        if(!id)throw new UnauthorizedException();
      }else if(!existing || !hash || hash.length!==128 || !timingSafeEqual(key,Buffer.from(hash,'hex'))){
        throw new UnauthorizedException();
      }
      const token=randomBytes(32).toString('hex');
      await db.query('DELETE FROM meting.sessions WHERE expires_at<=now()');
      // Recheck the credential under a row lock in case reset raced scrypt.
      const created=await db.query(`INSERT INTO meting.sessions(digest,account_id,expires_at)
        SELECT $1,id,now()+interval '12 hours' FROM meting.accounts
        WHERE id=$2 AND password_hash=$3 FOR UPDATE`,[digest(token),id,salt+':'+key.toString('hex')]);
      if(!created.rowCount)throw new UnauthorizedException();
      res.cookie(cookie,token,{...options,maxAge:lifetime});
      return {email};
    }finally{this.busy--}
  }

  @Post('logout')
  async logout(@Req() req:Request,@Res({passthrough:true}) res:Response){
    const session=readSession(req);
    await this.accounts.db.query('DELETE FROM meting.sessions WHERE digest=$1',[session]);
    res.clearCookie(cookie,options);
    return {ok:true};
  }
}
