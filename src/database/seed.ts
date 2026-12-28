import { drizzle } from 'drizzle-orm/node-postgres';
import { config } from '../config.js';
import { members, projects } from './schema.js';

const db = drizzle(config.DATABASE_URL);

if ((await db.$count(members)) > 0 || (await db.$count(projects)) > 0) {
  console.log('Database already has data, skipping seed.');
} else {
  await db.transaction(async (tx) => {
    await tx.insert(members).values([
      {
        name: 'Ada Park',
        email: 'ada@example.com',
        role: 'Structural Engineer',
        department: 'Engineering',
        skills: ['revit', 'steel'],
      },
      {
        name: 'Ben Ortiz',
        email: 'ben@example.com',
        role: 'Project Architect',
        department: 'Design',
        skills: ['revit', 'autocad'],
        weeklyCapacityHours: 32,
      },
      {
        name: 'Chloe Singh',
        email: 'chloe@example.com',
        role: 'Civil Engineer',
        department: 'Engineering',
        skills: ['civil3d'],
      },
      {
        name: 'Dev Shah',
        email: 'dev@example.com',
        role: 'Interior Designer',
        department: 'Design',
        skills: ['sketchup'],
        weeklyCapacityHours: 20,
      },
      {
        name: 'Elena Rossi',
        email: 'elena@example.com',
        role: 'Project Manager',
        department: 'Operations',
        skills: ['budgeting', 'scheduling'],
      },
      {
        name: 'Femi Ade',
        email: 'femi@example.com',
        role: 'Senior Engineer',
        department: 'Engineering',
        skills: ['steel', 'seismic', 'revit'],
        status: 'inactive',
      },
    ]);
    await tx.insert(projects).values([
      {
        name: 'Harbor Library',
        client: 'City of Oakland',
        status: 'active',
        startDate: '2026-09-01',
        endDate: '2027-06-30',
      },
      {
        name: 'Transit Center',
        client: 'Bay Transit',
        status: 'planned',
        startDate: '2027-02-01',
        endDate: '2028-01-31',
      },
      {
        name: 'Hillside Clinic',
        client: 'Northside Health',
        status: 'completed',
        startDate: '2025-01-15',
        endDate: '2026-03-31',
      },
    ]);
  });
  console.log('Seeded members and projects.');
}

await db.$client.end();
