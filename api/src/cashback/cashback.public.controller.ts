import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, type JwtPayload } from '../common/decorators/current-user.decorator';
import { BuyerGuard } from '../common/guards/buyer.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CashbackService } from './cashback.service';
import { CashbackQuoteDto } from './dto/cashback.dto';

@Controller('cashback')
export class CashbackPublicController {
  constructor(private readonly cashback: CashbackService) {}

  @Public()
  @Get('settings')
  settings() {
    return this.cashback.getPublicSettings();
  }

  @UseGuards(JwtAuthGuard, BuyerGuard)
  @Get('me')
  me(@CurrentUser() user: JwtPayload) {
    return this.cashback.getMe(user.sub);
  }

  @UseGuards(JwtAuthGuard, BuyerGuard)
  @Get('me/ledger')
  ledger(
    @CurrentUser() user: JwtPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.cashback.getLedger(
      user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 40,
    );
  }

  /** Подсказка по сумме с клиента. Создание заказа лимит не берёт из quote. */
  @UseGuards(JwtAuthGuard, BuyerGuard)
  @Post('quote')
  quote(@CurrentUser() user: JwtPayload, @Body() dto: CashbackQuoteDto) {
    return this.cashback.quote(user.sub, dto.payable, dto.goodsAmount);
  }
}
