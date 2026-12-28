import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { idSchema } from '../common/query.js';
import {
  type CreateProject,
  createProjectSchema,
  type ListProjects,
  listProjectsSchema,
  type UpdateProject,
  updateProjectSchema,
} from './projects.schemas.js';
import { ProjectsService } from './projects.service.js';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  create(@Body({ schema: createProjectSchema }) body: CreateProject) {
    return this.projects.create(body);
  }

  @Get()
  list(@Query({ schema: listProjectsSchema }) query: ListProjects) {
    return this.projects.list(query);
  }

  @Get(':id')
  get(@Param('id', { schema: idSchema }) id: string) {
    return this.projects.get(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateProjectSchema }) body: UpdateProject,
  ) {
    return this.projects.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: string) {
    return this.projects.remove(id);
  }
}
