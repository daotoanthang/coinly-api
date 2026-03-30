import { Module } from '@nestjs/common';
import { MailService } from './mail.service';

@Module({
  providers: [MailService],
  exports: [MailService], // 🔥 QUAN TRỌNG
})
export class MailModule {}
