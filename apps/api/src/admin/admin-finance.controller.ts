import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../common/auth/permissions';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { FinanceService } from './finance.service';
import { ReconciliationService } from './reconciliation.service';
import { ReasonDto } from './dto/console.dto';
import { ChargebackDecisionDto, ChargebackDto, ChargebackQuery, PayoutDto, PayoutQuery, ReconciliationQuery, RefundDto, RefundQuery } from './dto/finance.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/v1/finance')
export class AdminFinanceController {
  constructor(private readonly finance: FinanceService, private readonly reconciliation: ReconciliationService) {}

  @Get('payouts')
  @RequirePermission('finance.read')
  payouts(@Query() q: PayoutQuery) { return this.finance.payouts(q); }

  @Post('workers/:id/payouts')
  @RequirePermission('finance.settle')
  @ApiOperation({ summary: 'Record money paid to a professional Fixli owed' })
  pay(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: PayoutDto) { return this.finance.recordPayout(id, staffId, dto); }

  @Post('payouts/:id/fail')
  @HttpCode(200)
  @RequirePermission('finance.settle')
  @ApiOperation({ summary: 'The transfer failed: reverse it on the ledger' })
  fail(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ReasonDto) { return this.finance.failPayout(id, staffId, dto.reason); }

  @Get('refunds')
  @RequirePermission('finance.read')
  refunds(@Query() q: RefundQuery) { return this.finance.refunds(q); }

  @Post('project-payments/:id/refunds')
  @RequirePermission('finance.adjust')
  @ApiOperation({ summary: 'Send part or all of a card payment back (outside a dispute)' })
  refund(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: RefundDto) { return this.finance.refund(id, staffId, dto); }

  @Get('chargebacks')
  @RequirePermission('finance.read')
  chargebacks(@Query() q: ChargebackQuery) { return this.finance.chargebacks(q); }

  @Post('project-payments/:id/chargebacks')
  @RequirePermission('finance.adjust')
  @ApiOperation({ summary: "Log a chargeback from the customer's bank" })
  chargeback(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ChargebackDto) { return this.finance.logChargeback(id, staffId, dto); }

  @Post('chargebacks/:id/decide')
  @HttpCode(200)
  @RequirePermission('finance.adjust')
  decide(@Param('id') id: string, @CurrentUser('id') staffId: string, @Body() dto: ChargebackDecisionDto) { return this.finance.decideChargeback(id, staffId, dto); }

  @Get('reconciliation')
  @RequirePermission('finance.read')
  @ApiOperation({ summary: 'Do payments, payouts, refunds and the ledger agree? (default: last 30 days)' })
  report(@Query() q: ReconciliationQuery) {
    const to = q.to ? new Date(q.to) : new Date();
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - 30 * 86_400_000);
    return this.reconciliation.report(from, to);
  }
}
