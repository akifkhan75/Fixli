import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { DisputesService } from './disputes.service';
import { AppealDto, CreateDisputeDto } from './dto/dispute.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('disputes')
@ApiBearerAuth()
@Controller('disputes')
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post()
  @Roles('customer', 'worker')
  @ApiOperation({ summary: 'Raise a dispute on a job you are part of' })
  createDispute(@CurrentUser() user: { id: string; type: string }, @Body() dto: CreateDisputeDto) {
    return this.disputesService.createDispute(user, dto);
  }

  @Get('my-disputes')
  @ApiOperation({ summary: 'Disputes raised by you' })
  getMyDisputes(@CurrentUser('id') userId: string) {
    return this.disputesService.getUserDisputes(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A dispute you raised or are a party to' })
  getDisputeById(@Param('id') id: string, @CurrentUser() user: { id: string; type: string }) {
    return this.disputesService.getDisputeById(id, user);
  }

  @Post(':id/appeal')
  @Roles('customer', 'worker')
  @ApiOperation({ summary: 'Ask once for a decision to be looked at again (either side, within the appeal window)' })
  appeal(@Param('id') id: string, @CurrentUser() user: { id: string; type: string }, @Body() dto: AppealDto) {
    return this.disputesService.appeal(id, user, dto);
  }
}
