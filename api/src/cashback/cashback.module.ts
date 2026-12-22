import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CashbackAdminController } from './cashback-admin.controller';
import { CashbackExpiryWorker } from './cashback-expiry.worker';
import { CashbackPublicController } from './cashback.public.controller';
import { CashbackService } from './cashback.service';

@Module({
  imports: [PrismaModule],
  controllers: [CashbackPublicController, CashbackAdminController],
  providers: [CashbackService, CashbackExpiryWorker],
  exports: [CashbackService],
})
export class CashbackModule {}
