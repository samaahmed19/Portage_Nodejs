import { Module } from '@nestjs/common';
import { ProfileModule } from '../profile/profile.module';
import { WeeklyPlansController } from './weekly-plans.controller';
import { WeeklyPlansService } from './weekly-plans.service';

@Module({
  imports: [ProfileModule],
  controllers: [WeeklyPlansController],
  providers: [WeeklyPlansService],
})
export class WeeklyPlansModule {}
