import {BadRequestException,Body,Controller,Header,NotFoundException,Post,Req,UseGuards} from '@nestjs/common';
import type {Request} from 'express';
import {Accounts,LocalOnly} from './accounts';

@Controller('account/notes')
@UseGuards(LocalOnly)
export class NoteController {
  constructor(private readonly accounts:Accounts){}

  @Post()
  @Header('Cache-Control','no-store')
  async notes(@Req() req:Request,@Body() input:Record<string,unknown>){
    const owner=await this.accounts.owner(req);
    // Prevent a stale tab from saving under a different signed-in account.
    if(input?.email!==owner.email)throw new BadRequestException();
    const db=this.accounts.db;
    const {action,title,body,id}=input;
    if(action==='save'){
      if(typeof title!=='string'||!title.trim()||title.length>160||
         typeof body!=='string'||!body.trim()||body.length>16000||
         title.includes('\0')||body.includes('\0'))throw new BadRequestException();
      const result=await db.query(
        'INSERT INTO meting.notes(account_id,title,body) VALUES($1,$2,$3) RETURNING id',
        [owner.id,title.trim(),body]);
      return result.rows[0];
    }
    if(action==='list'){
      const result=await db.query(
        'SELECT id,title,created_at FROM meting.notes WHERE account_id=$1 ORDER BY created_at DESC',[owner.id]);
      return result.rows;
    }
    if(typeof id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
      throw new BadRequestException();
    if(action!=='read' && action!=='delete')throw new BadRequestException();
    const result=await db.query(action==='read'
      ? 'SELECT title,body FROM meting.notes WHERE id=$1 AND account_id=$2'
      : 'DELETE FROM meting.notes WHERE id=$1 AND account_id=$2 RETURNING id',
      [id,owner.id]);
    if(!result.rowCount)throw new NotFoundException();
    return result.rows[0];
  }
}
