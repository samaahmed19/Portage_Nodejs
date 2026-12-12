import { IsIn, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { GAME_TYPES, GameType } from '../common/portage/language-games';

export class GenerateGameDto {
  /** One of the types that fit the activity (GET /weekly-plans/:id/games lists them); the first when omitted. */
  @IsOptional() @IsIn(GAME_TYPES) gameType?: GameType;
  /** Optional hint for the AI, e.g. "use animals". Numbers, emails and links are removed before it is sent. */
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

export class UpdateGameDto {
  /** The whole game, same shape as `content` in the game; checked again on the server. */
  @IsObject() content: Record<string, unknown>;
}

export class AttemptDto {
  @IsInt() @Min(1) @Max(20) total: number;
  @IsInt() @Min(0) @Max(20) correct: number;
  @IsInt() @Min(0) @Max(3600) durationSec: number;
}
