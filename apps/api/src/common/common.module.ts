import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit/audit.service';
import { JobAccessService } from './access/job-access.service';
import { DomainEvents } from './events/domain-events';
import { StaffAccessService } from './access/staff-access.service';
import { LeaseService } from './lease/lease.service';
import { FeatureFlagsService } from './flags/feature-flags.service';
import { MarketplaceService } from '../marketplace/marketplace.service';

@Global()
@Module({
  providers: [AuditService, JobAccessService, DomainEvents, StaffAccessService, LeaseService, FeatureFlagsService, MarketplaceService],
  exports: [AuditService, JobAccessService, DomainEvents, StaffAccessService, LeaseService, FeatureFlagsService, MarketplaceService],
})
export class CommonModule {}
