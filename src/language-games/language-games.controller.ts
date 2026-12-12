import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { AttemptDto, GenerateGameDto, UpdateGameDto } from './language-games.dto';
import { LanguageGamesService } from './language-games.service';

const Uuid = new ParseUUIDPipe();

/** Phase 9: AI-written interactive language games on weekly plan activities (language domain, 3 to 6 years). */
@Controller()
export class LanguageGamesController {
  constructor(private readonly games: LanguageGamesService) {}

  /** Staff: drafts and approved games, eligible activities and whether AI is on. Child: approved games only. */
  @Get('weekly-plans/:id/games')
  @Roles('center_admin', 'specialist', 'child')
  forPlan(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.games.forPlan(u, id);
  }

  /** Writes a draft game for one activity with the AI. */
  @Post('weekly-plans/:id/items/:itemId/games')
  @Roles('center_admin', 'specialist')
  generate(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Param('itemId', Uuid) itemId: string, @Body() dto: GenerateGameDto, @ClientIp() ip?: string) {
    return this.games.generate(u, id, itemId, dto, ip);
  }

  @Get('language-games/:id')
  @Roles('center_admin', 'specialist', 'child')
  get(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.games.get(u, id);
  }

  @Put('language-games/:id')
  @Roles('center_admin', 'specialist')
  update(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: UpdateGameDto, @ClientIp() ip?: string) {
    return this.games.update(u, id, dto, ip);
  }

  @Post('language-games/:id/approve')
  @HttpCode(200)
  @Roles('center_admin', 'specialist')
  approve(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.games.approve(u, id, ip);
  }

  @Delete('language-games/:id')
  @HttpCode(204)
  @Roles('center_admin', 'specialist')
  async archive(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    await this.games.archive(u, id, ip);
  }

  /** The child account records one play (counts only; never a mastery). */
  @Post('language-games/:id/attempts')
  @Roles('child')
  attempt(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: AttemptDto) {
    return this.games.attempt(u, id, dto);
  }
}
