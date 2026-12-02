import { Controller, Get, Query } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { ALL_COUNTRY_CODES, COUNTRIES, type CountryListItem } from '@fixli/shared';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { FeatureFlagsService } from '../common/flags/feature-flags.service';
import { PrismaService } from '../database/prisma.service';

class FlagsQuery {
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
}

@ApiTags('config')
@Controller('config')
export class AppConfigController {
  constructor(private readonly config: ConfigService, private readonly flags: FeatureFlagsService, private readonly prisma: PrismaService) {}

  /** The switches as they apply to me (optionally for a city or service). Values only. */
  @ApiBearerAuth()
  @Get('flags')
  @ApiOperation({ summary: 'Feature switches resolved for the signed-in user' })
  async myFlags(@CurrentUser('id') userId: string, @Query() q: FlagsQuery) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { type: true, countryCode: true, createdAt: true } });
    return this.flags.resolveAll({
      userId, userType: u.type, country: u.countryCode, signedUpAt: u.createdAt,
      city: q.city, categories: q.category ? [q.category] : undefined,
    });
  }

  /** Country reference data + which countries may sign up right now. Public: needed before login. */
  @Public()
  @Get('countries')
  @ApiOperation({ summary: 'Countries and whether signup is open in each' })
  countries(): CountryListItem[] {
    const enabled = this.config.get<string[]>('ENABLED_COUNTRIES') ?? ['PK'];
    return ALL_COUNTRY_CODES.map((code) => ({ ...COUNTRIES[code], enabled: enabled.includes(code) }));
  }
}
