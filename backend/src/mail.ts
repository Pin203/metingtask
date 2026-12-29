import {BadRequestException,Body,Controller,Header,HttpException,Post,Req,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {randomBytes,createHash} from 'node:crypto';
import {createTransport} from 'nodemailer';
import type {Request} from 'express';
import {Accounts,LocalOnly} from './accounts';

function hash(code:string){return createHash('sha256').update(code).digest()}

@Controller('account')
@UseGuards(LocalOnly)
export class MailController {
  constructor(private readonly accounts:Accounts){}
  private attempts:number[]=[];
  private limit(){
    const now=Date.now();
    this.attempts=this.attempts.filter(time=>time>now-60000);
    if(this.attempts.length>=12)throw new HttpException('Try later',429);
    this.attempts.push(now);
  }
  private async deliver(id:string,email:string,purpose:string){
    const {METING_SMTP_HOST:host,METING_SMTP_USER:user,METING_SMTP_PASSWORD:pass}=process.env;
    if(!host || !user || !pass)throw new ServiceUnavailableException();
    if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}$/i.test(email))throw new BadRequestException();
    const code=randomBytes(24).toString('hex');
    const db=this.accounts.db;
    const result=await db.query(`
      INSERT INTO meting.account_tokens(account_id,purpose,digest,expires_at)
      VALUES($1,$2,$3,now()+interval '15 minutes')
      ON CONFLICT(account_id,purpose) DO UPDATE SET digest=excluded.digest,
        expires_at=excluded.expires_at, sent_at=now()
      WHERE meting.account_tokens.sent_at < now()-interval '1 minute'`,[id,purpose,hash(code)]);
    if(!result.rowCount)return;
    try{
      await createTransport({host,port:465,secure:true,auth:{user,pass},
        connectionTimeout:10000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true})
        .sendMail({from:user,to:{name:'',address:email},subject:'Xác minh email MetingTask',
          text:'Mã xác minh email của bạn có hiệu lực 15 phút. Không chia sẻ mã này.\n'+code});
    }catch{
      await db.query('DELETE FROM meting.account_tokens WHERE digest=$1',[hash(code)]);
      throw new ServiceUnavailableException();
    }
  }
  @Post('verify')
  @Header('Cache-Control','no-store')
  async verify(@Req() req:Request,@Body() data:{code?:string}){
    this.limit();
    const {id,email}=await this.accounts.owner(req);
    if(data?.code===undefined){
      await this.deliver(id,email,'verify');
      return {sent:true};
    }
    if(typeof data.code!=='string'||!/^[a-f0-9]{48}$/.test(data.code))throw new BadRequestException();
    const result=await this.accounts.db.query(`
      WITH used AS (DELETE FROM meting.account_tokens
        WHERE account_id=$1 AND purpose='verify' AND digest=$2 AND expires_at>now() RETURNING account_id)
      UPDATE meting.accounts SET verified_at=now() WHERE id IN (SELECT account_id FROM used)`,
      [id,hash(data.code)]);
    if(!result.rowCount)throw new BadRequestException();
    return {verified:true};
  }
}
