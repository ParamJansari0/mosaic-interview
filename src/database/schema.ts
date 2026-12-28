import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const memberStatus = pgEnum('member_status', ['active', 'inactive']);
export const projectStatus = pgEnum('project_status', [
  'planned',
  'active',
  'completed',
]);

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const members = pgTable(
  'members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    role: text('role').notNull(),
    department: text('department').notNull(),
    skills: text('skills')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    weeklyCapacityHours: integer('weekly_capacity_hours').notNull().default(40),
    status: memberStatus('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [
    index('members_department_idx').on(t.department),
    index('members_created_at_id_idx').on(t.createdAt, t.id),
    // GIN indexes the individual array elements, which is what @> searches.
    index('members_skills_idx').using('gin', t.skills),
    check(
      'members_capacity_range',
      sql`${t.weeklyCapacityHours} between 0 and 168`,
    ),
  ],
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    client: text('client').notNull(),
    status: projectStatus('status').notNull().default('planned'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    ...timestamps,
  },
  (t) => [
    index('projects_status_idx').on(t.status),
    index('projects_created_at_id_idx').on(t.createdAt, t.id),
    // A PATCH may send only one of the dates, so the database has to compare
    // the new value with the stored one.
    check('projects_date_order', sql`${t.endDate} >= ${t.startDate}`),
  ],
);

export const webhookEventStatus = pgEnum('webhook_event_status', [
  'pending',
  'processed',
]);

export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: text('event_id').notNull().unique(),
    payload: jsonb('payload').notNull(),
    status: webhookEventStatus('status').notNull().default('pending'),
    receivedAt: timestamp('received_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('webhook_events_status_received_idx').on(t.status, t.receivedAt)],
);

export const processedEvents = pgTable('processed_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventId: text('event_id')
    .notNull()
    .unique()
    .references(() => webhookEvents.eventId),
  processedAt: timestamp('processed_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Member = typeof members.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type ProcessedEvent = typeof processedEvents.$inferSelect;
