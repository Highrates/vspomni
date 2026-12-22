import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../common/guards/admin.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../common/decorators/current-user.decorator';
import { CashbackService } from './cashback.service';
import { AdjustCashbackDto, UpdateCashbackSettingsDto } from './dto/cashback.dto';

@Controller('cashback/admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class CashbackAdminController {
  constructor(private readonly cashback: CashbackService) {}

  @Get('settings')
  settings() {
    return this.cashback.getAdminSettings();
  }

  @Put('settings')
  updateSettings(
    @Body() dto: UpdateCashbackSettingsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.cashback.updateAdminSettings(dto, {
      userId: user.sub,
      email: user.email,
    });
  }

  @Get('users/:id')
  user(@Param('id') id: string) {
    return this.cashback.getUserAdmin(id);
  }

  @Post('users/:id/adjust')
  adjust(
    @Param('id') id: string,
    @Body() dto: AdjustCashbackDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.cashback.adjustUser(id, dto, user.sub);
  }
}
