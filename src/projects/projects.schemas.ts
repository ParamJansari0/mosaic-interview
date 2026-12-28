import { z } from 'zod';
import { csv, paginationFields, searchField } from '../common/query.js';
import { projectStatus } from '../database/schema.js';

const text = z.string().trim().min(1).max(200);
const status = z.enum(projectStatus.enumValues);

// The rule that endDate >= startDate is a database constraint, because a PATCH
// can change one date without sending the other.
export const createProjectSchema = z.strictObject({
  name: text,
  client: text,
  status: status.optional(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});

export const updateProjectSchema = createProjectSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field');

export const listProjectsSchema = z.strictObject({
  q: searchField,
  status: csv(status),
  /** Projects running at any point on or after / on or before these dates. */
  activeFrom: z.iso.date().optional(),
  activeTo: z.iso.date().optional(),
  sort: z
    .enum([
      'name',
      '-name',
      'startDate',
      '-startDate',
      'createdAt',
      '-createdAt',
    ])
    .default('-createdAt'),
  ...paginationFields,
});

export type CreateProject = z.infer<typeof createProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type ListProjects = z.infer<typeof listProjectsSchema>;
