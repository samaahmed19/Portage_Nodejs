import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { ErrorBody, ErrorCode } from './app-error';

interface PgLikeError {
  code?: string;
  constraint?: string;
  detail?: string;
}

const STATUS_CODES: Record<number, ErrorCode> = {
  400: 'VALIDATION_FAILED',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'DUPLICATE_VALUE',
  413: 'FILE_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
};

/** Maps a unique-constraint name to the API field it protects. */
const CONSTRAINT_FIELDS: Record<string, string> = {
  users_username_key: 'username',
  centers_code_key: 'code',
  user_contacts_login_unique: 'contacts',
  users_one_main_admin_per_center: 'isMainAdmin',
};

/**
 * One error shape everywhere: { statusCode, code, message, fields? }.
 * Postgres errors are translated (23505 → 409, 23503 → 404, 22P02 → 400, checks → 400).
 * Unexpected errors are logged with method + path only (no bodies, headers or user data).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<{ method: string; url: string }>();
    const body = this.toBody(exception);
    if (body.statusCode >= 500) {
      const err = exception as Error;
      this.logger.error(`${req.method} ${req.url.split('?')[0]}: ${err?.message ?? err}`, err?.stack);
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse() as Partial<ErrorBody> & { message?: string | string[] };
      if (typeof response === 'object' && response && 'code' in response && response.code) {
        return response as ErrorBody;
      }
      // class-validator (ValidationPipe) errors arrive as an array of messages.
      if (status === 400 && Array.isArray(response?.message)) {
        return { statusCode: 400, code: 'VALIDATION_FAILED', message: 'Validation failed', fields: toFields(response.message) };
      }
      const message = typeof response === 'string' ? response : String(response?.message ?? exception.message);
      return { statusCode: status, code: STATUS_CODES[status] ?? 'INTERNAL_ERROR', message };
    }

    const pg = exception as PgLikeError;
    switch (pg?.code) {
      case '23505': {
        const field = (pg.constraint && CONSTRAINT_FIELDS[pg.constraint]) || 'value';
        return { statusCode: 409, code: 'DUPLICATE_VALUE', message: 'Duplicate value', fields: { [field]: 'taken' } };
      }
      case '23503':
        return { statusCode: 404, code: 'NOT_FOUND', message: 'Related record not found' };
      case '22P02':
        return { statusCode: 400, code: 'INVALID_ID', message: 'Invalid id' };
      case '23514':
      case '23502':
      case '22003':
      case '22001':
        return { statusCode: 400, code: 'VALIDATION_FAILED', message: 'Validation failed' };
      default:
        return { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong' };
    }
  }
}

/** "fullName must be longer than..." → { fullName: "must be longer than..." } */
function toFields(messages: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const m of messages) {
    const [first, ...rest] = m.split(' ');
    const key = first.includes('.') ? first.split('.').pop()! : first;
    if (!fields[key]) fields[key] = rest.join(' ') || m;
  }
  return fields;
}
