import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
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
})
export class AppModule {}
