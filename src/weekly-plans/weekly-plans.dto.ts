import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PLAN_MAX_ITEMS } from '../common/portage/plan-rules';

export class CreatePlanDto {
  /** Ids of failed assessment items (from GET /assessments/:id/errors). */
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(PLAN_MAX_ITEMS) @IsUUID('all', { each: true }) itemIds: string[];
  /** First day of the week (YYYY-MM-DD); today when omitted. */
  @IsOptional() @IsDateString({ strict: true }) weekStart?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

/** Feature 4: the guardian's mark for one activity this week; null clears it. */
export class MarkHomeDto {
  @IsOptional() @IsIn(['done', 'not_done', null]) status: 'done' | 'not_done' | null;
}

/** Feature 4: the specialist's re-test of one activity; null clears it. */
export class CheckItemDto {
  @IsOptional() @IsIn(['mastered', 'not_yet', null]) result: 'mastered' | 'not_yet' | null;
}
