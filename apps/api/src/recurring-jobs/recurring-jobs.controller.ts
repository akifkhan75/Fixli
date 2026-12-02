import { RequirePermission } from '../common/auth/permissions';
import { Controller, Get, Post, Body, Param, Patch } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RecurringJobsService } from './recurring-jobs.service';
import { CreateRecurringJobDto } from './dto/recurring-job.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RequiresFeature } from '../common/features/feature.guard';

@ApiTags('recurring-jobs')
@ApiBearerAuth()
@RequiresFeature('recurring_jobs')
@Controller('recurring-jobs')
export class RecurringJobsController {
  constructor(private readonly recurringJobsService: RecurringJobsService) {}

  @Post('property/:propertyId')
  @Roles('customer')
  @ApiOperation({ summary: 'Set up a recurring job for one of your properties' })
  createRecurringJob(
    @Param('propertyId') propertyId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateRecurringJobDto,
  ) {
    return this.recurringJobsService.createRecurringJob(userId, propertyId, dto);
  }

  @Get('property/:propertyId')
  @Roles('customer')
  @ApiOperation({ summary: 'Recurring jobs for one of your properties' })
  getPropertyRecurringJobs(@Param('propertyId') propertyId: string, @CurrentUser('id') userId: string) {
    return this.recurringJobsService.getPropertyRecurringJobs(userId, propertyId);
  }

  @Patch(':id/cancel')
  @Roles('customer')
  @ApiOperation({ summary: 'Cancel one of your recurring jobs' })
  cancelRecurringJob(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.recurringJobsService.cancelRecurringJob(userId, id);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@RequiresFeature('recurring_jobs')
@Roles('admin')
@Controller('admin/v1/recurring-jobs')
export class AdminRecurringJobsController {
  constructor(private readonly recurringJobsService: RecurringJobsService) {}

  @Get('due')
  @RequirePermission('recurring.manage')
  @ApiOperation({ summary: 'Recurring jobs that are due now' })
  getDueJobs() {
    return this.recurringJobsService.getDueJobs();
  }
}
