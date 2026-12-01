import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ServiceCatalogService } from './service-catalog.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('service-catalog')
@Controller('service-catalog')
export class ServiceCatalogController {
  constructor(private readonly catalogService: ServiceCatalogService) {}

  @Public()
  @Get('categories')
  @ApiOperation({ summary: 'Get all service categories and their services' })
  getAllCategories() {
    return this.catalogService.getAllCategories(false);
  }

  @Public()
  @Get('categories/:id')
  @ApiOperation({ summary: 'Get category by ID' })
  getCategoryById(@Param('id') id: string) {
    return this.catalogService.getCategoryById(id);
  }
}
