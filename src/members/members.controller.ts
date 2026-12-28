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
  type CreateMember,
  createMemberSchema,
  type ListMembers,
  listMembersSchema,
  type UpdateMember,
  updateMemberSchema,
} from './members.schemas.js';
import { MembersService } from './members.service.js';

@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Post()
  create(@Body({ schema: createMemberSchema }) body: CreateMember) {
    return this.members.create(body);
  }

  @Get()
  list(@Query({ schema: listMembersSchema }) query: ListMembers) {
    return this.members.list(query);
  }

  @Get(':id')
  get(@Param('id', { schema: idSchema }) id: string) {
    return this.members.get(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateMemberSchema }) body: UpdateMember,
  ) {
    return this.members.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: string) {
    return this.members.remove(id);
  }
}
