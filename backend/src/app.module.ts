import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { LiveKitService } from './livekit.service';
import { MeetingsService } from './meetings.service';

@Module({
  controllers: [AppController],
  providers: [LiveKitService, MeetingsService],
})
export class AppModule {}
