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

@Module({
  imports: [AuthModule, JobsModule, ProjectsModule],
  controllers: [AdminController, AdminConsoleController, AdminProjectsController],
  providers: [AdminVerificationService, AdminService, StaffFeedService, AdminConsoleService, VerificationExpirySweeper, AdminProjectsService],
})
export class AdminModule {}
