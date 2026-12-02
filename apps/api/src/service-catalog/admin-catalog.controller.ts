import { Body, Controller, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../common/auth/permissions';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ServiceCatalogService } from './service-catalog.service';
import { CreateCategoryDto, CreateServiceDto, UpdateCategoryDto, UpdateServiceDto } from './dto/catalog.dto';

/** Staff changes to the catalogue (names in other languages and common problems live in the console controller). */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/v1/catalog')
export class AdminCatalogController {
  constructor(private readonly catalog: ServiceCatalogService) {}

  @Post('categories')
  @RequirePermission('catalog.edit')
  @ApiOperation({ summary: 'Create a service category' })
  createCategory(@Body() body: CreateCategoryDto, @CurrentUser('id') staffId: string) { return this.catalog.createCategory(body, staffId); }

  @Patch('categories/:id/details')
  @RequirePermission('catalog.edit')
  @ApiOperation({ summary: "Change a category's name, description or icon" })
  updateCategory(@Param('id') id: string, @Body() body: UpdateCategoryDto, @CurrentUser('id') staffId: string) { return this.catalog.updateCategory(id, body, staffId); }

  @Post('categories/:id/services')
  @RequirePermission('catalog.edit')
  @ApiOperation({ summary: 'Add a service to a category' })
  addService(@Param('id') categoryId: string, @Body() body: CreateServiceDto, @CurrentUser('id') staffId: string) { return this.catalog.addServiceToCategory(categoryId, body, staffId); }

  @Patch('services/:id')
  @RequirePermission('catalog.edit')
  @ApiOperation({ summary: 'Change or hide a service' })
  updateService(@Param('id') id: string, @Body() body: UpdateServiceDto, @CurrentUser('id') staffId: string) { return this.catalog.updateService(id, body, staffId); }
}
