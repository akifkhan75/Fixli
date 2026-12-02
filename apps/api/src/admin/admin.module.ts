import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminController } from './admin.controller';
import { AdminVerificationService } from './admin-verification.service';
import { AdminService } from './admin.service';
import { StaffFeedService } from './staff-feed.service';
import { AdminConsoleService } from './admin-console.service';
import { AdminConsoleController } from './admin-console.controller';
import { VerificationExpirySweeper } from './verification-expiry.sweeper';
import { JobsModule } from '../jobs/jobs.module';
import { ProjectsModule } from '../projects/projects.module';
import { AdminProjectsController } from './admin-projects.controller';
import { AdminProjectsService } from './admin-projects.service';
import { AdminFinanceController } from './admin-finance.controller';
import { AdminMarketplaceController } from './admin-marketplace.controller';
import { AdminMarketplaceService } from './admin-marketplace.service';
import { AdminAiController } from './admin-ai.controller';
import { AdminAiService } from './admin-ai.service';
import { FraudService } from './fraud.service';
import { AiModule } from '../ai/ai.module';
import { FinanceService } from './finance.service';
import { ReconciliationService } from './reconciliation.service';

@Module({
  imports: [AuthModule, JobsModule, ProjectsModule, AiModule],
  controllers: [AdminController, AdminConsoleController, AdminProjectsController, AdminFinanceController, AdminMarketplaceController, AdminAiController],
  providers: [AdminVerificationService, AdminService, StaffFeedService, AdminConsoleService, VerificationExpirySweeper, AdminProjectsService, FinanceService, ReconciliationService, AdminMarketplaceService, AdminAiService, FraudService],
})
export class AdminModule {}
