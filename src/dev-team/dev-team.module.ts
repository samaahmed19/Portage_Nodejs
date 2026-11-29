import { Module } from '@nestjs/common';
import { DevTeamController } from './dev-team.controller';
import { DevTeamService } from './dev-team.service';

@Module({
  controllers: [DevTeamController],
  providers: [DevTeamService],
})
export class DevTeamModule {}
