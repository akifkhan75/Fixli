import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../common/auth/permissions';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminMarketplaceService } from './admin-marketplace.service';
import { CategoryControlsDto, EmergencyClassDto, QuestionDto, ServiceAreaDto } from './dto/marketplace.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/v1')
export class AdminMarketplaceController {
  constructor(private readonly m: AdminMarketplaceService) {}

  @Patch('catalog/categories/:id/controls')
  @RequirePermission('config.edit')
  @ApiOperation({ summary: 'Risk level, required documents and safety tips (changes who gets this work)' })
  controls(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: CategoryControlsDto) { return this.m.setControls(id, staffId, dto); }

  @Put('catalog/categories/:id/questions')
  @RequirePermission('catalog.edit')
  @ApiOperation({ summary: 'Add or change an intake question (by key)' })
  question(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: QuestionDto) { return this.m.saveQuestion(id, staffId, dto); }

  @Get('config/service-areas')
  @RequirePermission('config.read')
  areas() { return this.m.areas(); }

  @Post('config/service-areas')
  @RequirePermission('config.edit')
  @ApiOperation({ summary: 'Add a place Trova serves (the first one in a country closes everywhere else)' })
  createArea(@CurrentUser('id') staffId: string, @Body() dto: ServiceAreaDto) { return this.m.createArea(staffId, dto); }

  @Put('config/service-areas/:id')
  @RequirePermission('config.edit')
  updateArea(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ServiceAreaDto) { return this.m.updateArea(id, staffId, dto); }

  @Get('config/emergency-classes')
  @RequirePermission('config.read')
  emergencies() { return this.m.emergencyClasses(); }

  @Put('config/emergency-classes/:kind')
  @RequirePermission('config.edit')
  saveEmergency(@Param('kind') kind: string, @CurrentUser('id') staffId: string, @Body() dto: EmergencyClassDto) { return this.m.saveEmergencyClass(kind, staffId, dto); }

  @Delete('config/emergency-classes/:kind')
  @RequirePermission('config.edit')
  @ApiOperation({ summary: 'Back to the built-in rule' })
  resetEmergency(@Param('kind') kind: string, @CurrentUser('id') staffId: string) { return this.m.resetEmergencyClass(kind, staffId); }
}
