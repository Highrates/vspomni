import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { RegistrationService } from './registration.service';
import { RegistrationCleanupWorker } from './registration-cleanup.worker';
import { YandexOauthService } from './yandex-oauth.service';
import { resolveJwtSecret } from './jwt-secret';
import { PrismaModule } from '../prisma/prisma.module';
import { CashbackModule } from '../cashback/cashback.module';

@Module({
  imports: [
    PrismaModule,
    CashbackModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret: resolveJwtSecret(config),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN', '12h') },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [
    AuthService,
    RegistrationService,
    RegistrationCleanupWorker,
    YandexOauthService,
    JwtStrategy,
  ],
  controllers: [AuthController],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
