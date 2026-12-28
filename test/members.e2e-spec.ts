import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { type Database, DB } from '../src/database/database.module.js';
import { type Member, members } from '../src/database/schema.js';

const missingId = '00000000-0000-4000-8000-000000000000';

describe('/members', () => {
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
    await db.delete(members);
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  const create = async (overrides: object = {}): Promise<Member> => {
    const res = await http()
      .post('/members')
      .send({
        name: 'Ada Park',
        email: 'ada@example.com',
        role: 'Engineer',
        department: 'Engineering',
        ...overrides,
      })
      .expect(201);
    return res.body;
  };

  const names = async (query: object) => {
    const res = await http().get('/members').query(query).expect(200);
    return res.body.data.map((m: Member) => m.name);
  };

  describe('create', () => {
    it('applies defaults and normalises the email', async () => {
      const member = await create({ email: ' ADA@Example.com ' });
      expect(member).toMatchObject({
        email: 'ada@example.com',
        skills: [],
        weeklyCapacityHours: 40,
        status: 'active',
      });
    });

    it('reports every invalid field', async () => {
      const res = await http()
        .post('/members')
        .send({
          name: '',
          email: 'nope',
          role: 'x',
          department: 'x',
          admin: true,
        })
        .expect(400);
      const message = res.body.message.join('\n');
      expect(message).toContain('name');
      expect(message).toContain('email');
      expect(message).toContain('admin');
    });

    it('returns 409 for a duplicate email, even when requests race', async () => {
      const body = {
        name: 'A',
        email: 'a@example.com',
        role: 'x',
        department: 'x',
      };
      const results = await Promise.all([
        http().post('/members').send(body),
        http().post('/members').send(body),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 409,
      ]);
    });

    it('returns 400 rather than 500 for a null byte', async () => {
      await http()
        .post('/members')
        .send({
          name: 'a\u0000b',
          email: 'a@example.com',
          role: 'x',
          department: 'x',
        })
        .expect(400);
    });
  });

  describe('get, update and delete', () => {
    it('gets a member', async () => {
      const member = await create();
      const res = await http().get(`/members/${member.id}`).expect(200);
      expect(res.body).toEqual(member);
    });

    it('changes only the fields sent', async () => {
      const member = await create({
        skills: ['revit'],
        weeklyCapacityHours: 20,
      });
      const res = await http()
        .patch(`/members/${member.id}`)
        .send({ role: 'Lead' })
        .expect(200);
      expect(res.body).toEqual({
        ...member,
        role: 'Lead',
        updatedAt: expect.any(String),
      });
      expect(res.body.updatedAt).not.toBe(member.updatedAt);
    });

    it('rejects an empty update', async () => {
      const member = await create();
      await http().patch(`/members/${member.id}`).send({}).expect(400);
    });

    it('deletes a member', async () => {
      const member = await create();
      await http().delete(`/members/${member.id}`).expect(204);
      await http().get(`/members/${member.id}`).expect(404);
    });

    it('returns 404 for an unknown id and 400 for a malformed one', async () => {
      await http().get(`/members/${missingId}`).expect(404);
      await http()
        .patch(`/members/${missingId}`)
        .send({ role: 'x' })
        .expect(404);
      await http().delete(`/members/${missingId}`).expect(404);
      await http().get('/members/not-a-uuid').expect(400);
    });
  });

  describe('list', () => {
    beforeEach(async () => {
      await create({
        name: 'Ada',
        email: 'ada@example.com',
        skills: ['revit', 'steel'],
      });
      await create({
        name: 'Ben',
        email: 'ben@example.com',
        role: 'Architect',
        department: 'Design',
        skills: ['revit'],
        weeklyCapacityHours: 20,
      });
      await create({
        name: 'Cy_',
        email: 'cy@example.com',
        department: 'Operations',
        status: 'inactive',
      });
    });

    it.each([
      ['search is case-insensitive', { q: 'ADA' }, ['Ada']],
      ['search covers role', { q: 'archi' }, ['Ben']],
      ['search treats _ literally', { q: '_' }, ['Cy_']],
      ['search treats % literally', { q: '%' }, []],
      [
        'several departments',
        { department: 'Design,Operations' },
        ['Ben', 'Cy_'],
      ],
      ['all skills required', { skills: 'revit,steel' }, ['Ada']],
      ['status', { status: 'inactive' }, ['Cy_']],
      ['minimum capacity', { minCapacity: 21 }, ['Ada', 'Cy_']],
      [
        'filters combine',
        { q: 'example', department: 'Design', skills: 'revit' },
        ['Ben'],
      ],
    ])('%s', async (_name, query, expected) => {
      expect(await names({ ...query, sort: 'name' })).toEqual(expected);
    });

    it('sorts descending', async () => {
      expect(await names({ sort: '-name' })).toEqual(['Cy_', 'Ben', 'Ada']);
    });

    it('paginates, with a partial last page and an empty one after it', async () => {
      const res = await http().get('/members?sort=name&limit=2').expect(200);
      expect(res.body.meta).toEqual({ page: 1, limit: 2, total: 3 });
      expect(await names({ sort: 'name', limit: 2, page: 2 })).toEqual(['Cy_']);
      expect(await names({ sort: 'name', limit: 2, page: 3 })).toEqual([]);
    });

    it('does not repeat or skip rows when sort values tie', async () => {
      const pages = await Promise.all(
        [1, 2, 3].map((page) =>
          names({ sort: 'weeklyCapacityHours', limit: 1, page }),
        ),
      );
      expect(new Set(pages.flat())).toEqual(new Set(['Ada', 'Ben', 'Cy_']));
    });

    it.each([
      'limit=101',
      'page=0',
      'sort=email',
      'departmnt=Design',
      'status=x',
    ])('rejects ?%s', async (query) => {
      await http().get(`/members?${query}`).expect(400);
    });
  });
});
