import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../common/auth/permissions';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminProjectsService } from './admin-projects.service';
import { ProjectListQuery, ReasonDto } from './dto/console.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/v1/projects')
export class AdminProjectsController {
  constructor(private readonly projects: AdminProjectsService) {}

  @Get()
  @RequirePermission('projects.read')
  @ApiOperation({ summary: 'Projects, newest first (status, hidden, search; paged)' })
  list(@Query() q: ProjectListQuery) { return this.projects.list(q); }

  @Get(':id')
  @RequirePermission('projects.read')
  @ApiOperation({ summary: 'One project: stages, payments, prices, disputes' })
  detail(@Param('id') id: string) { return this.projects.detail(id); }

  @Get(':id/transcript')
  @RequirePermission('chat.read')
  @ApiOperation({ summary: 'The chat between the customer and the hired professional (audited)' })
  transcript(@Param('id') id: string, @CurrentUser('id') staffId: string) { return this.projects.transcript(id, staffId); }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermission('projects.manage')
  @ApiOperation({ summary: 'Cancel a project (refused while a stage is in progress; held money for later stages is refunded)' })
  cancel(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ReasonDto) { return this.projects.cancel(id, staffId, dto.reason); }

  @Post(':id/hide')
  @HttpCode(200)
  @RequirePermission('projects.manage')
  @ApiOperation({ summary: 'Hide a project that is not hired yet from professionals' })
  hide(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ReasonDto) { return this.projects.hide(id, staffId, dto.reason); }

  @Post(':id/unhide')
  @HttpCode(200)
  @RequirePermission('projects.manage')
  unhide(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ReasonDto) { return this.projects.unhide(id, staffId, dto.reason); }
}
