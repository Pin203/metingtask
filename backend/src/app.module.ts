import {GoogleController} from "./google";
import {MailController} from "./mail";
import {NoteController} from './notes';
import {AccountController,Accounts,LocalOnly} from './accounts';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { LiveKitService } from './livekit.service';
import { MeetingsService } from './meetings.service';

@Module({
  controllers: [AppController,GoogleController,AccountController,MailController,NoteController],
  providers: [LiveKitService, MeetingsService,Accounts,LocalOnly],
})
export class AppModule {}
