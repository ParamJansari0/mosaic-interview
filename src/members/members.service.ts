import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, arrayContains, asc, desc, eq, gte, inArray } from 'drizzle-orm';
import { type Page, search } from '../common/query.js';
import { type Database, DB } from '../database/database.module.js';
import { type Member, members } from '../database/schema.js';
import type {
  CreateMember,
  ListMembers,
  UpdateMember,
} from './members.schemas.js';

const sortColumns = {
  name: members.name,
  createdAt: members.createdAt,
  weeklyCapacityHours: members.weeklyCapacityHours,
};

@Injectable()
export class MembersService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(input: CreateMember): Promise<Member> {
    const [member] = await this.db.insert(members).values(input).returning();
    return member;
  }

  async list(query: ListMembers): Promise<Page<Member>> {
    const { q, department, status, skills, minCapacity, sort, page, limit } =
      query;

    // and() skips undefined conditions, so absent filters simply drop out.
    const where = and(
      search(q, [members.name, members.email, members.role]),
      department && inArray(members.department, department),
      status && eq(members.status, status),
      skills && arrayContains(members.skills, skills), // has every skill
      minCapacity !== undefined
        ? gte(members.weeklyCapacityHours, minCapacity)
        : undefined,
    );

    const direction = sort.startsWith('-') ? desc : asc;
    const column =
      sortColumns[sort.replace('-', '') as keyof typeof sortColumns];

    const [data, total] = await Promise.all([
      this.db
        .select()
        .from(members)
        .where(where)
        // id breaks ties, so rows can't move between pages.
        .orderBy(direction(column), direction(members.id))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db.$count(members, where),
    ]);

    return { data, meta: { page, limit, total } };
  }

  async get(id: string): Promise<Member> {
    const [member] = await this.db
      .select()
      .from(members)
      .where(eq(members.id, id));
    return this.found(member, id);
  }

  // One statement, with no read first, so a concurrent delete can't slip between.
  async update(id: string, input: UpdateMember): Promise<Member> {
    const [member] = await this.db
      .update(members)
      .set(input)
      .where(eq(members.id, id))
      .returning();
    return this.found(member, id);
  }

  async remove(id: string): Promise<void> {
    const [member] = await this.db
      .delete(members)
      .where(eq(members.id, id))
      .returning();
    this.found(member, id);
  }

  private found(member: Member | undefined, id: string): Member {
    if (!member) throw new NotFoundException(`Member ${id} not found`);
    return member;
  }
}
