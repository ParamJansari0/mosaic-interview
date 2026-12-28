import {
  type ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  type HttpException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { DrizzleQueryError } from 'drizzle-orm';
import pg from 'pg';

/**
 * Turns database constraint violations into client errors. Anything it doesn't
 * recognise goes to Nest's default handler, which logs it and returns a 500.
 */
@Catch(DrizzleQueryError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  catch(error: DrizzleQueryError, host: ArgumentsHost) {
    super.catch(toHttpException(error.cause) ?? error, host);
  }
}

function toHttpException(cause: unknown): HttpException | undefined {
  if (!(cause instanceof pg.DatabaseError)) return undefined;

  switch (cause.code) {
    case '23505': // unique_violation
      return new ConflictException(`Already exists (${cause.constraint})`);
    case '23514': // check_violation
      return new BadRequestException(`Invalid value (${cause.constraint})`);
    case '22021': // invalid text, such as a null byte
      return new BadRequestException('Invalid characters in text');
    default:
      return undefined;
  }
}
