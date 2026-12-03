import { Controller, Post, Get, Delete, Body, Param, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { AdminLoginDto, ChangePasswordDto, CodeLoginDto, LoginDto, RefreshDto, ResetPasswordDto, SignupDto, StartPhoneDto, TotpActivateDto, TotpEnableDto, TotpSetupDto, VerifyPhoneDto } from './dto/auth.dto';
import { StaffTwoFactorService } from './staff-two-factor.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService, private readonly twoFactor: StaffTwoFactorService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('signup')
  @ApiOperation({ summary: 'Register a customer or worker with phone + password' })
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('phone/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a signup code to a phone (same answer if the number already has an account)' })
  startPhone(@Body() dto: StartPhoneDto, @Req() req: { ip?: string }) {
    return this.authService.startPhone(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('phone/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check the code; returns a 15-minute single-use signupToken' })
  verifyPhone(@Body() dto: VerifyPhoneDto) {
    return this.authService.verifyPhone(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password/forgot')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a password-reset code (same answer whether or not the account exists)' })
  forgotPassword(@Body() dto: StartPhoneDto, @Req() req: { ip?: string }) {
    return this.authService.forgotPassword(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a new password with the code; signs out every device' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with phone + password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login/code/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a sign-in code (same answer whether or not the account exists)' })
  startLoginCode(@Body() dto: StartPhoneDto, @Req() req: { ip?: string }) {
    return this.authService.startLoginCode(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login/code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with the texted code, no password' })
  loginWithCode(@Body() dto: CodeLoginDto) {
    return this.authService.loginWithCode(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Staff sign-in with email + password' })
  adminLogin(@Body() dto: AdminLoginDto) {
    return this.authService.adminLogin(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/totp/setup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Staff: start authenticator setup with a one-time setup token (legacy login path)' })
  beginTotp(@Body() dto: TotpSetupDto) {
    return this.twoFactor.begin(dto.setupToken);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/totp/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Staff: confirm the first code with a setup token; signs in and returns recovery codes' })
  activateTotp(@Body() dto: TotpActivateDto) {
    return this.authService.activateStaffTwoFactor(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/totp/enable/start')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Staff: start authenticator setup from Account settings' })
  beginTotpWhileSignedIn(@CurrentUser('id') userId: string) {
    return this.twoFactor.beginForUserId(userId);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/totp/enable')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Staff: confirm authenticator setup from Account settings; returns recovery codes once' })
  enableTotpWhileSignedIn(@CurrentUser('id') userId: string, @Body() dto: TotpEnableDto) {
    return this.twoFactor.activateForUserId(userId, dto.code);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange a refresh token for a new token pair (single use)' })
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Sign out of this device' })
  logout(@CurrentUser('id') userId: string, @CurrentUser('sid') sid: string) {
    return this.authService.logout(userId, sid);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current user (used to restore a session)' })
  me(@CurrentUser('id') userId: string) {
    return this.authService.me(userId);
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Devices signed in to this account' })
  sessions(@CurrentUser('id') userId: string, @CurrentUser('sid') sid: string) {
    return this.authService.listSessions(userId, sid);
  }

  @Delete('sessions/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Sign a device out' })
  revokeSession(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.authService.revokeSession(userId, id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change password; signs out all other devices' })
  changePassword(
    @CurrentUser('id') userId: string,
    @CurrentUser('sid') sid: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, sid, dto);
  }
}
