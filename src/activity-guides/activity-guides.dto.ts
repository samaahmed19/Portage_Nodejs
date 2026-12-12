import { IsBoolean, IsIn, IsObject, IsOptional } from 'class-validator';

const DOMAINS = ['infant', 'social', 'language', 'self_help', 'cognitive', 'motor'];

export class GenerateGuidesDto {
  /** One domain, or every domain from birth to three years when omitted. */
  @IsOptional() @IsIn(DOMAINS) domainId?: string;
  /** true = rewrite every guide; default = only activities without one. */
  @IsOptional() @IsBoolean() all?: boolean;
}

export class ApproveGuideDto {
  /** The guide as the center approves it; omit to approve the AI's draft as it is. */
  @IsOptional() @IsObject() content?: Record<string, unknown>;
}

export class ListGuidesQuery {
  @IsOptional() @IsIn(DOMAINS) domainId?: string;
}
