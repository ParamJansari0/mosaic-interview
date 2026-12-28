import { z } from 'zod';
import { csv, paginationFields, searchField } from '../common/query.js';
import { memberStatus } from '../database/schema.js';

const text = z.string().trim().min(1).max(200);
const skill = z.string().trim().toLowerCase().min(1).max(50);
const status = z.enum(memberStatus.enumValues);

// Defaults live in the database, not here. With .default(), .partial() would
// still fill in missing fields, and a PATCH would silently reset them.
export const createMemberSchema = z.strictObject({
  name: text,
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  role: text,
  department: text,
  skills: z.array(skill).max(50).optional(),
  weeklyCapacityHours: z.number().int().min(0).max(168).optional(),
  status: status.optional(),
});

export const updateMemberSchema = createMemberSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field');

export const listMembersSchema = z.strictObject({
  q: searchField,
  department: csv(text),
  status: status.optional(),
  skills: csv(skill),
  minCapacity: z.coerce.number().int().min(0).max(168).optional(),
  sort: z
    .enum([
      'name',
      '-name',
      'createdAt',
      '-createdAt',
      'weeklyCapacityHours',
      '-weeklyCapacityHours',
    ])
    .default('-createdAt'),
  ...paginationFields,
});

export type CreateMember = z.infer<typeof createMemberSchema>;
export type UpdateMember = z.infer<typeof updateMemberSchema>;
export type ListMembers = z.infer<typeof listMembersSchema>;
