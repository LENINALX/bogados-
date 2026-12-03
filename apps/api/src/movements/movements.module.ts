import { Module, forwardRef } from '@nestjs/common';
import { MovementsService } from './movements.service';
import { MovementsController } from './movements.controller';
import { ActivityModule } from '../activity/activity.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TermsModule } from '../terms/terms.module';

@Module({
  imports: [forwardRef(() => ActivityModule), NotificationsModule, TermsModule],
  controllers: [MovementsController],
  providers: [MovementsService],
})
export class MovementsModule {}
