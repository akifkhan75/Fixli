import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { NotificationService } from '../src/notifications/notifications.service';

/** Doc 12 marketplace controls: nothing is limited until staff set it, then it holds everywhere. */
describe('Marketplace controls (audit phase E, e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  const tag = `mkt${Date.now()}`;
  const suffix = String(Date.now()).slice(-6);
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const as = (w: string) => ({ Authorization: `Bearer ${tokens[w]}` });
  const http = () => request(app.getHttpServer());
  const HOME = { lat: 24.92, lng: 67.09 };
  let category: string;
  let addressId: string;
  let n = 0;

  async function user(k: string, type: 'customer' | 'worker' | 'admin', roles: string[] = []) {
    const u = await prisma.user.create({ data: { name: `${k} Person`, email: `${tag}-${k}@t.com`, phone: type === 'admin' ? null : `+92305${suffix}${n++}`, password: await bcrypt.hash('blue-Tiger-42', 4), type, countryCode: 'PK', adminRoles: roles } });
    if (type === 'worker') {
      await prisma.worker.create({ data: { id: u.id, activationStatus: 'ACTIVE', isOnline: true, isVerified: true, currency: 'PKR', serviceLat: HOME.lat, serviceLng: HOME.lng, serviceRadius: 15, services: { create: [{ categoryId: category }] }, workingHours: { create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMinute: 0, endMinute: 1440 })) } } });
    }
    const s = await prisma.session.create({ data: { userId: u.id, deviceId: `d-${tag}-${k}`, refreshTokenHash: 'x', expiresAt: new Date(Date.now() + 3600_000) } });
    ids[k] = u.id;
    tokens[k] = jwt.sign({ sub: u.id, type, sid: s.id });
  }
  const send = (over: Record<string, unknown> = {}) =>
    http().post('/api/job-requests').set(as('cust')).send({ categoryId: category, addressId, when: 'TOMORROW', description: 'Please help', idempotencyKey: `${tag}-${Math.random().toString(36).slice(2)}`, ...over });
  const matched = async (jobId: string) => (await prisma.jobMatch.findMany({ where: { jobRequestId: jobId } })).map((m) => m.workerId).sort();
  const controls = (body: object, who = 'super') => http().patch(`/api/admin/v1/catalog/categories/${category}/controls`).set(as(who)).send(body);

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
    await app.init();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
    category = (await prisma.serviceCategory.create({ data: { name: `E2E_${tag}` } })).id;
    await user('cust', 'customer');
    await user('licensed', 'worker');
    await user('plain', 'worker');
    await user('super', 'admin', ['Super Admin']);
    await user('content', 'admin', ['Content']);
    addressId = (await prisma.address.create({ data: { userId: ids.cust, streetAddress: 'House 1', area: 'Gulshan', city: 'Karachi', country: 'PK', latitude: HOME.lat, longitude: HOME.lng } })).id;
    await prisma.verificationCase.create({ data: { workerId: ids.licensed, type: 'TRADE_LICENSE', status: 'APPROVED', documentKeys: [], expiresAt: new Date(Date.now() + 30 * 86_400_000) } });
  }, 60_000);

  afterAll(async () => {
    await app.get(NotificationService).idle();
    await prisma.serviceArea.deleteMany({ where: { name: { startsWith: tag } } });
    await prisma.emergencyClass.deleteMany({});
    await prisma.serviceCategory.update({ where: { id: category }, data: { isActive: false, riskLevel: 'LOW', requiredCredentials: [] } });
    await app.close();
  });

  it('with nothing set, both professionals get the request', async () => {
    const j = await send().expect(201);
    expect(await matched(j.body.id)).toEqual([ids.licensed, ids.plain].sort());
  });

  it('required documents: only Super Admin sets them; without one there is no request and no price', async () => {
    const before = await send().expect(201); // matched while open to everyone
    await controls({ requiredCredentials: ['TRADE_LICENSE'] }, 'content').expect(403);
    const set = await controls({ requiredCredentials: ['TRADE_LICENSE'] }).expect(200);
    expect(set.body).toMatchObject({ professionals: 2, holdingDocuments: 1 });
    const j = await send().expect(201);
    expect(await matched(j.body.id)).toEqual([ids.licensed]);
    const price = await http().post(`/api/job-requests/${before.body.id}/offers`).set(as('plain')).send({ amount: 100_000 }).expect(403);
    expect(price.body.error.code).toBe('CREDENTIAL_REQUIRED');
    await http().post(`/api/job-requests/${j.body.id}/request-worker`).set(as('cust')).send({ workerId: ids.plain }).expect(400);
    const me = await http().get('/api/workers/me').set(as('plain')).expect(200);
    expect(me.body.credentialsNeeded).toEqual([expect.objectContaining({ categoryId: category, types: ['TRADE_LICENSE'] })]);
    // An expired document stops counting.
    await prisma.verificationCase.updateMany({ where: { workerId: ids.licensed }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await matched((await send().expect(201)).body.id)).toEqual([]);
    await prisma.verificationCase.updateMany({ where: { workerId: ids.licensed }, data: { expiresAt: null } });
    await controls({ requiredCredentials: [] }).expect(200);
  });

  it('gas and water SOS send someone without the documents; electrical SOS does not, and clients cannot ask for it', async () => {
    const own = await prisma.serviceCategory.findUniqueOrThrow({ where: { id: category } });
    await controls({ requiredCredentials: ['INSURANCE'] }).expect(200); // nobody holds it
    for (const kind of ['GAS', 'WATER', 'ELECTRIC']) await prisma.emergencyClass.upsert({ where: { kind }, create: { kind, categoryNames: [own.name] }, update: { categoryNames: [own.name] } });
    const sos = async (kind: string) => (await http().post('/api/safety/sos').set(as('cust')).send({ kind, addressId, idempotencyKey: `${tag}-doc-${kind}` }).expect(200)).body.jobRequestId as string;
    for (const kind of ['GAS', 'WATER']) {
      const id = await sos(kind);
      const job = await prisma.jobRequest.findUniqueOrThrow({ where: { id } });
      expect(job).toMatchObject({ skipDocuments: true, status: 'AWAITING_WORKER' });
      await http().post(`/api/job-requests/${id}/accept`).set(as(job.assignedWorkerId === ids.plain ? 'plain' : 'licensed')).expect(201);
      await prisma.jobRequest.update({ where: { id }, data: { status: 'CANCELLED' } });
    }
    const electric = await prisma.jobRequest.findUniqueOrThrow({ where: { id: await sos('ELECTRIC') } });
    expect(electric).toMatchObject({ skipDocuments: false, assignedWorkerId: null });
    expect(await matched(electric.id)).toEqual([]);
    await send({ skipDocuments: true }).expect(400);
    await prisma.emergencyClass.deleteMany({});
    await controls({ requiredCredentials: [] }).expect(200);
  });

  it('high risk: needs the badge and no open safety report, and always a photo', async () => {
    await controls({ riskLevel: 'HIGH', safetyTips: { en: 'Switch off the power first.' } }).expect(200);
    const report = await prisma.incident.create({ data: { reporterId: ids.cust, targetId: ids.plain, type: 'REPORT_USER', severity: 'MODERATE' } });
    const j = await send().expect(201);
    expect(await matched(j.body.id)).toEqual([ids.licensed]);
    await prisma.incident.update({ where: { id: report.id }, data: { status: 'RESOLVED' } });
    await prisma.worker.update({ where: { id: ids.plain }, data: { isVerified: false } });
    expect(await matched((await send().expect(201)).body.id)).toEqual([ids.licensed]);
    await prisma.worker.update({ where: { id: ids.plain }, data: { isVerified: true } });
    await prisma.jobRequest.update({ where: { id: j.body.id }, data: { status: 'ARRIVED', assignedWorkerId: ids.licensed } });
    await http().put('/api/admin/v1/config/flags/REQUIRE_JOB_PHOTOS').set(as('super')).send({ value: false }).expect(200);
    const start = await http().post(`/api/job-requests/${j.body.id}/start`).set(as('licensed')).send({}).expect(400);
    expect(start.body.error.code).toBe('PHOTO_REQUIRED');
    await http().put('/api/admin/v1/config/flags/REQUIRE_JOB_PHOTOS').set(as('super')).send({ value: true }).expect(200);
    const cats = await http().get('/api/service-catalog/categories').expect(200);
    expect(cats.body.find((c: any) => c.id === category)).toMatchObject({ riskLevel: 'HIGH', safetyTips: { en: 'Switch off the power first.' } });
    await controls({ riskLevel: 'LOW', safetyTips: {} }).expect(200);
  });

  it('intake questions: checked when sent, kept as asked, and old apps still get through', async () => {
    const put = (body: object) => http().put(`/api/admin/v1/catalog/categories/${category}/questions`).set(as('content')).send(body);
    await put({ key: 'floor', type: 'SINGLE', label: { en: 'Which floor?' }, options: [{ value: 'g', label: { en: 'Ground' } }] }).expect(400);
    await put({ key: 'floor', type: 'SINGLE', required: true, label: { en: 'Which floor?', ur: 'کون سی منزل؟' }, options: [{ value: 'g', label: { en: 'Ground' } }, { value: 'u', label: { en: 'Upper' } }] }).expect(200);
    await send().expect(201); // no answers at all: an older app
    expect((await send({ answers: {} }).expect(400)).body.error.code).toBe('QUESTION_REQUIRED');
    expect((await send({ answers: { floor: 'x' } }).expect(400)).body.error.code).toBe('INVALID_ANSWER');
    // A phone with an older list of questions: the extra answer is dropped, not refused.
    const j = await send({ answers: { floor: 'u', removed_question: 'x' } }).expect(201);
    expect(j.body.answers).toEqual([{ key: 'floor', label: { en: 'Which floor?', ur: 'کون سی منزل؟' }, answer: { en: 'Upper' } }]);
    const feed = await http().get('/api/workers/me/requests').set(as('licensed'));
    if (feed.status === 200) expect(feed.body.find((x: any) => x.id === j.body.id)?.answers).toEqual(j.body.answers);
    await put({ key: 'floor', type: 'SINGLE', label: { en: 'Floor?' }, isActive: false, options: [{ value: 'g', label: { en: 'Ground' } }, { value: 'u', label: { en: 'Upper' } }] }).expect(200);
    expect((await http().get(`/api/job-requests/${j.body.id}`).set(as('cust')).expect(200)).body.answers[0].label.en).toBe('Which floor?');
  });

  it('service areas: open everywhere until the first one, then only inside (emergencies always)', async () => {
    await http().post('/api/admin/v1/config/service-areas').set(as('content')).send({}).expect(403);
    const lahore = { countryCode: 'PK', name: `${tag} Lahore`, city: 'Lahore', latitude: 31.52, longitude: 74.35, radiusKm: 30 };
    const area = await http().post('/api/admin/v1/config/service-areas').set(as('super')).send(lahore).expect(201);
    try {
      expect((await send().expect(400)).body.error.code).toBe('OUTSIDE_SERVICE_AREA');
      await send({ isEmergency: true }).expect(201);
      const project = { categoryId: category, addressId, title: 'New kitchen', description: 'Replace it', workType: 'RENOVATION', idempotencyKey: `${tag}-project-1` };
      expect((await http().post('/api/projects').set(as('cust')).send(project).expect(400)).body.error.code).toBe('OUTSIDE_SERVICE_AREA');
      await http().put(`/api/admin/v1/config/service-areas/${area.body.id}`).set(as('super')).send({ ...lahore, city: 'Karachi', latitude: HOME.lat, longitude: HOME.lng }).expect(200);
      await send().expect(201);
    } finally {
      await http().put(`/api/admin/v1/config/service-areas/${area.body.id}`).set(as('super')).send({ ...lahore, isActive: false }).expect(200);
    }
    await send().expect(201);
  });

  it('SOS goes where the rule says, with its own time to accept, and back to the built-in rule on reset', async () => {
    const own = await prisma.serviceCategory.findUniqueOrThrow({ where: { id: category } });
    await http().put('/api/admin/v1/config/emergency-classes/GAS').set(as('super')).send({ categoryNames: ['NOPE'] }).expect(400);
    await http().put('/api/admin/v1/config/emergency-classes/FIRE').set(as('super')).send({ categoryNames: [own.name] }).expect(404);
    await http().put('/api/admin/v1/config/emergency-classes/GAS').set(as('super')).send({ categoryNames: [own.name], acceptSeconds: 60 }).expect(200);
    const sos = await http().post('/api/safety/sos').set(as('cust')).send({ kind: 'GAS', addressId, idempotencyKey: `${tag}-sos-1` }).expect(200);
    const job = await prisma.jobRequest.findUniqueOrThrow({ where: { id: sos.body.jobRequestId }, include: { sosDispatch: true } });
    expect(job.categoryId).toBe(category);
    expect(job.sosDispatch!.acceptSeconds).toBe(60);
    expect(job.sosDispatch!.expiresAt!.getTime() - Date.now()).toBeLessThan(61_000);
    await http().delete('/api/admin/v1/config/emergency-classes/GAS').set(as('super')).expect(200);
    const list = await http().get('/api/admin/v1/config/emergency-classes').set(as('super')).expect(200);
    expect(list.body.find((x: any) => x.kind === 'GAS')).toMatchObject({ builtIn: 'PLUMBING', categoryNames: null });
    for (const action of ['catalog.controls_saved', 'catalog.question_saved', 'config.area_created', 'config.area_updated', 'config.emergency_saved', 'config.emergency_reset']) {
      expect(await prisma.auditLog.count({ where: { action, actorId: { in: [ids.super, ids.content] } } })).toBeGreaterThan(0);
    }
  });
});
