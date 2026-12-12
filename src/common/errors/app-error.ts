import { HttpException } from '@nestjs/common';

/**
 * Stable error codes. The Flutter app translates by `code`, never by `message`.
 * Keep this list in sync with docs/API.md and the app's error_text.dart.
 */
export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'INVALID_ID'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'DUPLICATE_VALUE'
  | 'CENTER_SUSPENDED'
  | 'WRONG_PASSWORD'
  | 'WEAK_PASSWORD'
  | 'MAIN_ADMIN_PROTECTED'
  | 'SPECIALIST_HAS_CHILDREN'
  | 'INVALID_SPECIALIST'
  | 'CANNOT_REMOVE_SELF'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_FILE'
  | 'TOO_MANY_REQUESTS'
  | 'IMPORT_PARSE_FAILED'
  | 'PDF_NOT_AVAILABLE'
  | 'CATALOG_EMPTY'
  | 'ASSESSMENT_IN_PROGRESS'
  | 'ASSESSMENT_LOCKED'
  | 'ANSWER_OUT_OF_ORDER'
  | 'DOMAIN_STOPPED'
  | 'ASSESSMENT_NOT_READY'
  | 'GUEST_READ_ONLY'
  | 'GUEST_DISABLED'
  | 'PLAN_ITEMS_INVALID'
  | 'PLAN_ARCHIVED'
  | 'ASSESSMENT_NOT_DUE'
  | 'CHILD_TOO_YOUNG'
  | 'CHILD_TOO_OLD'
  | 'SESSION_IN_FUTURE'
  | 'SESSIONS_EXIST'
  | 'NO_DEFAULT_BOOK'
  | 'AI_UNAVAILABLE'
  | 'AI_REFUSED'
  | 'AI_LIMIT_REACHED'
  | 'GAME_NOT_ELIGIBLE'
  | 'GAME_INVALID'
  | 'GUIDE_INVALID'
  | 'GUIDE_JOB_RUNNING'
  | 'INTERNAL_ERROR';

export interface ErrorBody {
  statusCode: number;
  code: ErrorCode;
  message: string;
  fields?: Record<string, string>;
}

export class AppError extends HttpException {
  constructor(status: number, code: ErrorCode, message: string, fields?: Record<string, string>) {
    const body: ErrorBody = { statusCode: status, code, message };
    if (fields) body.fields = fields;
    super(body, status);
  }
}

export const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const forbidden = (code: ErrorCode = 'FORBIDDEN', message = 'Not allowed') => new AppError(403, code, message);
export const badRequest = (code: ErrorCode, message: string, fields?: Record<string, string>) =>
  new AppError(400, code, message, fields);
export const conflict = (fields: Record<string, string>, message = 'Duplicate value') =>
  new AppError(409, 'DUPLICATE_VALUE', message, fields);
export const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'The sign-in details are not correct');
