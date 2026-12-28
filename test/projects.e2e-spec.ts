import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { type Database, DB } from '../src/database/database.module.js';
import { type Project, projects } from '../src/database/schema.js';

describe('/projects', () => {
  let app: INestApplication<App>;
  let db: Database;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    db = app.get(DB);
  });

  beforeEach(async () => {
    await db.delete(projects);
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  const create = async (overrides: object = {}): Promise<Project> => {
    const res = await http()
      .post('/projects')
      .send({
        name: 'Library',
        client: 'Oakland',
        startDate: '2026-01-01',
        endDate: '2026-06-30',
        ...overrides,
      })
      .expect(201);
    return res.body;
  };

  it('creates, reads, updates and deletes', async () => {
    const project = await create();
    expect(project).toMatchObject({
      status: 'planned',
      startDate: '2026-01-01',
    });

    const res = await http()
      .patch(`/projects/${project.id}`)
      .send({ status: 'active' })
      .expect(200);
    expect(res.body).toMatchObject({ name: 'Library', status: 'active' });

    await http().delete(`/projects/${project.id}`).expect(204);
    await http().get(`/projects/${project.id}`).expect(404);
  });

  it('rejects dates in the wrong order, including a one-sided update', async () => {
    const project = await create();
    await http()
      .patch(`/projects/${project.id}`)
      .send({ endDate: '2025-12-31' })
      .expect(400);
    await http()
      .post('/projects')
      .send({
        name: 'x',
        client: 'x',
        startDate: '2026-02-01',
        endDate: '2026-01-01',
      })
      .expect(400);
  });

  it.each([
    ['client search', { q: 'transit' }, ['Station']],
    ['several statuses', { status: 'planned,active' }, ['Library', 'Station']],
    [
      'overlap includes the boundary day',
      { activeFrom: '2026-06-30', activeTo: '2026-07-01' },
      ['Library'],
    ],
    [
      'overlap spanning both',
      { activeFrom: '2026-06-01', activeTo: '2026-12-01' },
      ['Library', 'Station'],
    ],
  ])('filters by %s', async (_name, query, expected) => {
    await create();
    await create({
      name: 'Station',
      client: 'Bay Transit',
      status: 'active',
      startDate: '2026-08-01',
      endDate: '2027-01-31',
    });
    const res = await http()
      .get('/projects')
      .query({ ...query, sort: 'name' })
      .expect(200);
    expect(res.body.data.map((p: Project) => p.name)).toEqual(expected);
  });
});
