import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../common/auth/permissions';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { DisputesService } from './disputes.service';
import { DisputeListQuery, ResolveDisputeDto } from './dto/dispute.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/v1/disputes')
export class AdminDisputesController {
  constructor(private readonly disputes: DisputesService) {}

  @Get()
  @RequirePermission('disputes.read')
  @ApiOperation({ summary: 'Disputes, newest first (status, category, job or project; paged)' })
  list(@Query() q: DisputeListQuery) { return this.disputes.listForStaff(q); }

  @Patch(':id/resolve')
  @RequirePermission('disputes.resolve')
  @ApiOperation({ summary: 'Review, resolve or close a dispute, or decide an appeal' })
  resolve(@Param('id') id: string, @Body() dto: ResolveDisputeDto, @CurrentUser('id') staffId: string) {
    return this.disputes.updateDisputeStatus(id, dto, staffId);
  }
}
