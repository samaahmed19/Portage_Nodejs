import { Module } from '@nestjs/common';
import { ProfileModule } from '../profile/profile.module';
import { AssessmentsModule } from '../assessments/assessments.module';
import { CyclesController } from './cycles.controller';
import { CyclesService } from './cycles.service';

@Module({
  imports: [ProfileModule, AssessmentsModule],
  controllers: [CyclesController],
  providers: [CyclesService],
})
export class CyclesModule {}
