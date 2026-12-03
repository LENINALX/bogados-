import { Module } from '@nestjs/common';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { AccountTokensService } from './account-tokens.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { loginThrottlerOptions } from './login-throttle';
import { LoginEventsService } from './login-events.service';
import { TwoFactorService } from './two-factor.service';
import { FirmSignupService } from './firm-signup.service';
import { LoginAlertService } from './login-alert.service';
import { TermsModule } from '../terms/terms.module';

@Module({
  imports: [
    ThrottlerModule.forRoot(loginThrottlerOptions),
    TermsModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('jwt.secret'),
        signOptions: {
          // «7d», «12h»… (formato de `ms`); @nestjs/jwt 11 lo tipa como StringValue
          expiresIn: config.get<string>('jwt.expiresIn', '7d') as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AccountTokensService, LoginEventsService, TwoFactorService, FirmSignupService, LoginAlertService, JwtStrategy],
  exports: [AuthService, AccountTokensService, JwtModule],
})
export class AuthModule {}
