import { Module } from '@nestjs/common';
import { ProfileModule } from '../profile/profile.module';
import { LanguageGamesController } from './language-games.controller';
import { LanguageGamesService } from './language-games.service';

@Module({
  imports: [ProfileModule],
  controllers: [LanguageGamesController],
  providers: [LanguageGamesService],
})
export class LanguageGamesModule {}
