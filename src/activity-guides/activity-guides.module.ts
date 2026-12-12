import { Module } from '@nestjs/common';
import { ActivityGuidesController } from './activity-guides.controller';
import { ActivityGuidesService } from './activity-guides.service';

@Module({ controllers: [ActivityGuidesController], providers: [ActivityGuidesService], exports: [ActivityGuidesService] })
export class ActivityGuidesModule {}
