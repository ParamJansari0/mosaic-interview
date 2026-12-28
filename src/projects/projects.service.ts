import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, lte } from 'drizzle-orm';
import { type Page, search } from '../common/query.js';
import { type Database, DB } from '../database/database.module.js';
import { type Project, projects } from '../database/schema.js';
import type {
  CreateProject,
  ListProjects,
  UpdateProject,
} from './projects.schemas.js';

const sortColumns = {
  name: projects.name,
  startDate: projects.startDate,
  createdAt: projects.createdAt,
};

@Injectable()
export class ProjectsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(input: CreateProject): Promise<Project> {
    const [project] = await this.db.insert(projects).values(input).returning();
    return project;
  }

  async list(query: ListProjects): Promise<Page<Project>> {
    const { q, status, activeFrom, activeTo, sort, page, limit } = query;

    const where = and(
      search(q, [projects.name, projects.client]),
      status && inArray(projects.status, status),
      // Two ranges overlap when each one starts before the other ends.
      activeFrom ? gte(projects.endDate, activeFrom) : undefined,
      activeTo ? lte(projects.startDate, activeTo) : undefined,
    );

    const direction = sort.startsWith('-') ? desc : asc;
    const column =
      sortColumns[sort.replace('-', '') as keyof typeof sortColumns];

    const [data, total] = await Promise.all([
      this.db
        .select()
        .from(projects)
        .where(where)
        .orderBy(direction(column), direction(projects.id))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db.$count(projects, where),
    ]);

    return { data, meta: { page, limit, total } };
  }

  async get(id: string): Promise<Project> {
    const [project] = await this.db
      .select()
      .from(projects)
      .where(eq(projects.id, id));
    return this.found(project, id);
  }

  async update(id: string, input: UpdateProject): Promise<Project> {
    const [project] = await this.db
      .update(projects)
      .set(input)
      .where(eq(projects.id, id))
      .returning();
    return this.found(project, id);
  }

  async remove(id: string): Promise<void> {
    const [project] = await this.db
      .delete(projects)
      .where(eq(projects.id, id))
      .returning();
    this.found(project, id);
  }

  private found(project: Project | undefined, id: string): Project {
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }
}
