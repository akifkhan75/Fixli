import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { RequirePermission } from '../common/auth/permissions';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuditService } from '../common/audit/audit.service';
import { AdminAiService } from './admin-ai.service';
import { FraudService } from './fraud.service';
import { ReasonDto } from './dto/console.dto';

class UsageQuery {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsIn(['kind', 'model', 'promptVersion']) groupBy?: 'kind' | 'model' | 'promptVersion';
}
class SignalQuery {
  @IsOptional() @IsIn(['OPEN', 'DISMISSED']) status?: 'OPEN' | 'DISMISSED';
  @IsOptional() @IsString() @MaxLength(64) cursor?: string;
}
class MetricDto {
  @IsString() @MaxLength(60) metric: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/v1/ai')
export class AdminAiController {
  constructor(private readonly ai: AdminAiService, private readonly fraud: FraudService, private readonly audit: AuditService) {}

  @Get('usage')
  @RequirePermission('ai.read')
  @ApiOperation({ summary: 'Calls, validity, latency, tokens, cost, safety flags and overrides (default: 30 days)' })
  usage(@Query() q: UsageQuery) {
    const to = q.to ? new Date(q.to) : new Date();
    return this.ai.usage(q.from ? new Date(q.from) : new Date(to.getTime() - 30 * 86_400_000), to, q.groupBy);
  }

  @Get('helpers')
  @RequirePermission('dashboard.view')
  @ApiOperation({ summary: 'Whether the staff AI helpers are switched on' })
  helpers() { return this.ai.helpers(); }

  @Post('incidents/:id/summary')
  @HttpCode(200)
  @RequirePermission('safety.manage')
  incident(@Param('id') id: string, @CurrentUser('id') staffId: string) { return this.ai.summariseIncident(id, staffId); }

  @Post('disputes/:id/summary')
  @HttpCode(200)
  @RequirePermission('disputes.resolve')
  dispute(@Param('id') id: string, @CurrentUser('id') staffId: string) { return this.ai.summariseDispute(id, staffId); }

  @Get('anomalies')
  @RequirePermission('dashboard.view')
  @ApiOperation({ summary: 'Weekly figures whose last week is unusual (plain statistics, no AI)' })
  anomalies() { return this.ai.anomalies(); }

  @Post('anomalies/explain')
  @HttpCode(200)
  @RequirePermission('ai.read')
  explain(@Body() dto: MetricDto, @CurrentUser('id') staffId: string) { return this.ai.explainAnomaly(dto.metric, staffId); }

  @Get('signals')
  @RequirePermission('safety.read')
  signals(@Query() q: SignalQuery) { return this.ai.signals(q.status ?? 'OPEN', q.cursor); }

  @Post('signals/run')
  @HttpCode(200)
  @RequirePermission('safety.manage')
  @ApiOperation({ summary: 'Look for signals now instead of waiting for the next run' })
  async run(@CurrentUser('id') staffId: string) {
    const found = await this.fraud.run();
    await this.audit.record({ actorId: staffId, action: 'signal.search_run', entityType: 'FraudSignal', after: { found } });
    return { found };
  }

  @Post('signals/:id/dismiss')
  @HttpCode(200)
  @RequirePermission('safety.manage')
  dismiss(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ReasonDto) { return this.ai.dismiss(id, staffId, dto.reason); }
}
