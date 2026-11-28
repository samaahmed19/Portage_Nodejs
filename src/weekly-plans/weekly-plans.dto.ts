import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PLAN_MAX_ITEMS } from '../common/portage/plan-rules';

export class CreatePlanDto {
  /** Ids of failed assessment items (from GET /assessments/:id/errors). */
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(PLAN_MAX_ITEMS) @IsUUID('all', { each: true }) itemIds: string[];
  /** First day of the week (YYYY-MM-DD); today when omitted. */
  @IsOptional() @IsDateString({ strict: true }) weekStart?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
