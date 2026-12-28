import { ilike, or, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { z } from 'zod';

export const idSchema = z.uuid();

export const paginationFields = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const searchField = z.string().trim().min(1).max(100).optional();

/** Accepts `?skills=a,b` and `?skills=a&skills=b`. */
export const csv = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (value) =>
      value === undefined
        ? undefined
        : [value]
            .flat()
            .flatMap((v) => (typeof v === 'string' ? v.split(',') : []))
            .map((v) => v.trim())
            .filter(Boolean),
    z.array(item).min(1).max(50).optional(),
  );

/** `%` and `_` are ILIKE wildcards, so user input has to have them escaped. */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/** Case-insensitive "contains" across several columns. */
export const search = (
  q: string | undefined,
  columns: PgColumn[],
): SQL | undefined =>
  q ? or(...columns.map((c) => ilike(c, `%${escapeLike(q)}%`))) : undefined;

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}
