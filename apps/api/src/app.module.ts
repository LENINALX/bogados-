import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { MailModule } from './mail/mail.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { TenantsModule } from './tenants/tenants.module';
import { UsersModule } from './users/users.module';
import { CasesModule } from './cases/cases.module';
import { NotesModule } from './notes/notes.module';
import { DocumentsModule } from './documents/documents.module';
import { MessagesModule } from './messages/messages.module';
import { ActivityModule } from './activity/activity.module';
import { ClientsModule } from './clients/clients.module';
import { StorageModule } from './storage/storage.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { TasksModule } from './tasks/tasks.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { TermsModule } from './terms/terms.module';
import { ExportsModule } from './exports/exports.module';
import { RetentionModule } from './retention/retention.module';
import { SearchModule } from './search/search.module';
import { MovementsModule } from './movements/movements.module';
import { ScheduleModule } from '@nestjs/schedule';
import { RequestRateLimitInterceptor } from './common/rate-limit/request-rate-limit';
import { DemoProtectionInterceptor } from './common/demo/demo-protection.interceptor';
import { PrismaService } from './prisma/prisma.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env', '../../.env', 'apps/api/.env'],
    }),
    PrismaModule,
    MailModule,
    StorageModule,
    HealthModule,
    AuthModule,
    TenantsModule,
    UsersModule,
    CasesModule,
    NotesModule,
    MovementsModule,
    DocumentsModule,
    MessagesModule,
    ActivityModule,
    ClientsModule,
    DashboardModule,
    TasksModule,
    NotificationsModule,
    AppointmentsModule,
    TermsModule,
    ExportsModule,
    SearchModule,
    RetentionModule,
    ScheduleModule.forRoot(),
  ],
  providers: [
    // Límite de peticiones en toda la API: por usuario (o IP sin sesión) y más estricto en rutas costosas
    {
      provide: APP_INTERCEPTOR,
      useFactory: (reflector: Reflector, config: ConfigService) =>
        new RequestRateLimitInterceptor(reflector, config.get<boolean>('rateLimit.enabled', true)),
      inject: [Reflector, ConfigService],
    },
    // Demo pública con las contraseñas a la vista: sin cambios de cuenta, ajustes, usuarios ni borrados
    {
      provide: APP_INTERCEPTOR,
      useFactory: (config: ConfigService, prisma: PrismaService) =>
        new DemoProtectionInterceptor(config.get<string>('demoTenantSlug', ''), async (slug) => {
          const tenant = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
          return tenant?.id ?? null;
        }),
      inject: [ConfigService, PrismaService],
    },
  ],
})
export class AppModule {}
