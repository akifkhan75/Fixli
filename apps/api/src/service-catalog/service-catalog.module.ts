import { Module } from '@nestjs/common';
import { ServiceCatalogService } from './service-catalog.service';
import { ServiceCatalogController } from './service-catalog.controller';
import { AdminCatalogController } from './admin-catalog.controller';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [ServiceCatalogController, AdminCatalogController],
  providers: [ServiceCatalogService],
})
export class ServiceCatalogModule {}
