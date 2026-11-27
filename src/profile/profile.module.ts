import { Module } from '@nestjs/common';
import { AccountPhotoController, ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

@Module({
  controllers: [ProfileController, AccountPhotoController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
