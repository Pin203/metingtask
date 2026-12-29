import {BadRequestException,Body,Controller,Header,HttpException,Post,Req,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {randomBytes,createHash} from 'node:crypto';
import {createTransport} from 'nodemailer';
import type {Request} from 'express';
import {Accounts,LocalOnly,derive} from './accounts';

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
        .sendMail({from:user,to:{name:'',address:email},subject:purpose==='reset'?'Đặt lại mật khẩu MetingTask':'Xác minh email MetingTask',
          text:(purpose==='reset'?'Mã đặt lại mật khẩu':'Mã xác minh email')+' có hiệu lực 15 phút. Không chia sẻ mã này.\n'+code});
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

  @Post('forgot')
  @Header('Cache-Control','no-store')
  async forgot(@Body() data:{email?:string}){
    this.limit();
    const email=typeof data?.email==='string'?data.email.trim().toLowerCase():'';
    if(!email || email.length>254)throw new BadRequestException();
    // Keep both the response and the wait independent of mailbox delivery.
    void this.accounts.db.query('SELECT id FROM meting.accounts WHERE email=$1 AND google_subject IS NULL AND verified_at IS NOT NULL',[email])
      .then(({rows})=>rows.length?this.deliver(rows[0].id,email,'reset'):undefined)
      .catch(()=>console.warn('Password recovery unavailable'));
    return {ok:true};
  }

  private busy=false;
  @Post('reset')
  @Header('Cache-Control','no-store')
  async reset(@Body() data:{code?:string,password?:string}){
    this.limit();
    const {code,password}=data||{};
    if(typeof code!=='string'||!/^[a-f0-9]{48}$/.test(code)||
       typeof password!=='string'||password.length<12||password.length>128)throw new BadRequestException();
    if(this.busy)throw new ServiceUnavailableException();
    this.busy=true;
    try{
      const salt=randomBytes(16).toString('hex');
      const credential=salt+':'+(await derive(password,salt)).toString('hex');
      const client=await this.accounts.db.connect();
      try{
        await client.query('BEGIN');
        const {rows}=await client.query(`DELETE FROM meting.account_tokens
          WHERE purpose='reset' AND digest=$1 AND expires_at>now() RETURNING account_id`,[hash(code)]);
        if(!rows.length)throw new BadRequestException();
        const id=rows[0].account_id;
        const updated=await client.query('UPDATE meting.accounts SET password_hash=$1 WHERE id=$2 AND verified_at IS NOT NULL',[credential,id]);
        if(!updated.rowCount)throw new BadRequestException();
        await client.query('DELETE FROM meting.sessions WHERE account_id=$1',[id]);
        await client.query('DELETE FROM meting.account_tokens WHERE account_id=$1',[id]);
        await client.query('COMMIT');
        return {ok:true};
      }catch(error){await client.query('ROLLBACK');throw error}
      finally{client.release()}
    }finally{this.busy=false}
  }
}
