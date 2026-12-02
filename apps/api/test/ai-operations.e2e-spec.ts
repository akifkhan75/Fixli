import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { NotificationService } from '../src/notifications/notifications.service';
import { AI_PROVIDER } from '../src/ai/providers/ai-provider';
import { FraudService } from '../src/admin/fraud.service';

/** Doc 12 AI operations: what the AI costs and does, drafts only when switched on, rule-based signals. */
describe('AI operations (audit phase F, e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  const tag = `aiops${Date.now()}`;
  const suffix = String(Date.now()).slice(-6);
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const as = (w: string) => ({ Authorization: `Bearer ${tokens[w]}` });
  const http = () => request(app.getHttpServer());
  const prompts: string[] = [];
  let categoryId: string;
  let n = 0;
  const provider = {
    name: 'fake', model: `${tag}-model`, available: () => true,
    generate: async (input: { prompt: string }, _ms: number, onUsage?: (u: { inputTokens: number; outputTokens: number }) => void) => {
      prompts.push(input.prompt);
      onUsage?.({ inputTokens: 100, outputTokens: 20 });
      return input.prompt.includes('placeholders in square brackets') ? 'A short draft.' : JSON.stringify({ categoryCode: 'PLUMBING', issueCodes: [], urgency: 'standard', severity: 'low', summary: 'Leak', confidence: 0.9, lifeThreatening: false, hazards: [], questions: [] });
    },
  };

  async function user(k: string, type: 'customer' | 'worker' | 'admin', roles: string[] = []) {
    const u = await prisma.user.create({ data: { name: `${k} Zzperson`, email: `${tag}-${k}@t.com`, phone: type === 'admin' ? null : `+92306${suffix}${n++}`, password: await bcrypt.hash('blue-Tiger-42', 4), type, countryCode: 'PK', adminRoles: roles } });
    if (type === 'worker') await prisma.worker.create({ data: { id: u.id, activationStatus: 'ACTIVE', currency: 'PKR' } });
    const s = await prisma.session.create({ data: { userId: u.id, deviceId: `d-${tag}-${k}`, refreshTokenHash: 'x', expiresAt: new Date(Date.now() + 3600_000) } });
    ids[k] = u.id;
    tokens[k] = jwt.sign({ sub: u.id, type, sid: s.id });
  }

  beforeAll(async () => {
    process.env.AI_PRICES = JSON.stringify({ [`${tag}-model`]: { input: 1, output: 5 } });
    const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(AI_PROVIDER).useValue(provider).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
    await app.init();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
    categoryId = (await prisma.serviceCategory.upsert({ where: { name: 'PLUMBING' }, update: { isActive: true }, create: { name: 'PLUMBING' } })).id;
    await user('cust', 'customer');
    await user('pro', 'worker');
    await user('super', 'admin', ['Super Admin']);
    await user('analyst', 'admin', ['Analytics']);
    await user('safety', 'admin', ['Safety']);
    await user('content', 'admin', ['Content']);
  }, 60_000);

  afterAll(async () => {
    await app.get(NotificationService).idle();
    await prisma.featureFlag.deleteMany({ where: { key: 'AI_STAFF_HELPERS' } });
    await prisma.fraudSignal.deleteMany({ where: { userId: { in: Object.values(ids) } } });
    await app.close();
    delete process.env.AI_PRICES;
  });

  it('records tokens, cost and whether the customer kept the suggestion', async () => {
    const a = await http().post('/api/ai/analyze').set(as('cust')).send({ description: 'Water under the sink' }).expect(201);
    const address = await prisma.address.create({ data: { userId: ids.cust, streetAddress: 'H1', city: 'Karachi', country: 'PK', latitude: 24.9, longitude: 67.1 } });
    await http().post('/api/job-requests').set(as('cust')).send({ categoryId, addressId: address.id, when: 'TOMORROW', description: 'Water under the sink', analysisId: a.body.analysisId, idempotencyKey: `${tag}-job-1` }).expect(201);
    expect(await prisma.jobAiAnalysis.findUniqueOrThrow({ where: { id: a.body.analysisId } })).toMatchObject({ inputTokens: 100, outputTokens: 20, costMicros: 200, overridden: false });
    await http().get('/api/admin/v1/ai/usage').set(as('content')).expect(403);
    const u = await http().get('/api/admin/v1/ai/usage?groupBy=model').set(as('analyst')).expect(200);
    expect(u.body.rows.find((r: any) => r.group === `${tag}-model`)).toMatchObject({ calls: 1, valid: 1, inputTokens: 100, costMicros: 200, unpricedCalls: 0, compared: 1, overridden: 0 });
    for (const g of ['kind', 'promptVersion']) await http().get(`/api/admin/v1/ai/usage?groupBy=${g}`).set(as('analyst')).expect(200);
    await http().get('/api/admin/v1/ai/usage?groupBy=ownerId').set(as('analyst')).expect(400);
  });

  it('drafts: nothing is sent while switched off; on, the text goes without names or numbers', async () => {
    const i = await prisma.incident.create({ data: { reporterId: ids.cust, targetId: ids.pro, type: 'REPORT_USER', severity: 'MODERATE', description: 'pro Zzperson asked me to call 03001234567' } });
    const j = await prisma.jobRequest.create({ data: { customerId: ids.cust, customerName: 'c', description: 'x', categoryId, assignedWorkerId: ids.pro, status: 'COMPLETED' } });
    const d = await prisma.dispute.create({ data: { jobRequestId: j.id, raisedById: ids.cust, category: 'QUALITY', reason: 'cust Zzperson is unhappy' } });
    const sent = prompts.length;
    expect((await http().post(`/api/admin/v1/ai/incidents/${i.id}/summary`).set(as('safety')).expect(403)).body.error.code).toBe('AI_HELPERS_OFF');
    await http().post(`/api/admin/v1/ai/disputes/${d.id}/summary`).set(as('super')).expect(403);
    await http().post('/api/admin/v1/ai/anomalies/explain').set(as('analyst')).send({ metric: 'Requests' }).expect(403);
    expect(prompts.length).toBe(sent);
    await http().put('/api/admin/v1/config/flags/AI_STAFF_HELPERS').set(as('super')).send({ value: true }).expect(200);
    const out = await http().post(`/api/admin/v1/ai/incidents/${i.id}/summary`).set(as('safety')).expect(200);
    expect(out.body.draft).toBe('A short draft.');
    await http().post(`/api/admin/v1/ai/disputes/${d.id}/summary`).set(as('super')).expect(200);
    expect(prompts.slice(sent).join('\n')).not.toMatch(/Zzperson|0300/);
    expect(await prisma.auditLog.count({ where: { action: 'ai.draft_made', entityId: { in: [i.id, d.id] } } })).toBe(2);
    await http().get('/api/admin/v1/ai/anomalies').set(as('analyst')).expect(200);
    expect((await http().get('/api/admin/v1/ai/helpers').set(as('content')).expect(200)).body).toEqual({ enabled: true });
    await prisma.dispute.delete({ where: { id: d.id } });
  });

  it('signals: rules find a shared phone, a customer hiring themselves, no-shows and cancellations; dismissed stays dismissed', async () => {
    await user('twin', 'customer');
    await user('trip', 'customer');
    for (const k of ['cust', 'pro', 'twin', 'trip']) await prisma.session.create({ data: { userId: ids[k], deviceId: `shared-${tag}`, refreshTokenHash: 'y', expiresAt: new Date(Date.now() + 3600_000) } });
    await prisma.worker.update({ where: { id: ids.pro }, data: { noShowCount: 3 } });
    await prisma.jobRequest.createMany({ data: Array.from({ length: 6 }, () => ({ customerId: ids.twin, customerName: 't', description: 'x', status: 'CANCELLED' as const, cancelledById: ids.twin })) });
    expect(await app.get(FraudService).sweep()).toBeGreaterThanOrEqual(7);
    const mine = async () => (await http().get('/api/admin/v1/ai/signals').set(as('safety')).expect(200)).body.items.filter((s: any) => Object.values(ids).includes(s.userId));
    const kinds = (await mine()).map((s: any) => `${s.kind}:${s.userId}`);
    expect(kinds).toEqual(expect.arrayContaining([`SHARED_DEVICE:${ids.twin}`, `SELF_DEALING:${ids.pro}`, `NO_SHOWS:${ids.pro}`, `CANCELLATIONS:${ids.twin}`]));
    const one = (await mine()).find((s: any) => s.kind === 'NO_SHOWS');
    await http().post(`/api/admin/v1/ai/signals/${one.id}/dismiss`).set(as('analyst')).send({ reason: 'Hospital stay' }).expect(403);
    await http().post(`/api/admin/v1/ai/signals/${one.id}/dismiss`).set(as('safety')).send({ reason: 'Hospital stay' }).expect(200);
    await http().post('/api/admin/v1/ai/signals/run').set(as('safety')).expect(200);
    expect((await mine()).map((s: any) => s.id)).not.toContain(one.id);
    expect(await prisma.fraudSignal.count({ where: { key: `NO_SHOWS:${ids.pro}` } })).toBe(1);
  });
});
