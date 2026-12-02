import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { PROPERTY_KINDS, SosKind } from '../safety/dto/safety.dto';
import { BUILT_IN_SOS } from '../safety/sos-categories';
import { CategoryControlsDto, EmergencyClassDto, QuestionDto, ServiceAreaDto } from './dto/marketplace.dto';

const json = (v: unknown) => v as Prisma.InputJsonValue;

/** Staff settings behind the marketplace controls. Every change is audited with before and after. */
@Injectable()
export class AdminMarketplaceService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async setControls(categoryId: string, staffId: string, dto: CategoryControlsDto) {
    const pick = { riskLevel: true, requiredCredentials: true, safetyTips: true } as const;
    const before = await this.prisma.serviceCategory.findUnique({ where: { id: categoryId }, select: pick });
    if (!before) throw new NotFoundException('Category not found');
    let tips: Prisma.InputJsonValue | typeof Prisma.DbNull | undefined;
    if (dto.safetyTips !== undefined) {
      const entries = Object.entries(dto.safetyTips).filter(([k, v]) => ['en', 'ur', 'ar'].includes(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim().slice(0, 600)]);
      if (entries.length && !entries.some(([k]) => k === 'en')) throw new BadRequestException({ code: 'ENGLISH_REQUIRED', message: 'Write the English tips too.' });
      tips = entries.length ? Object.fromEntries(entries) : Prisma.DbNull;
    }
    const after = await this.prisma.serviceCategory.update({
      where: { id: categoryId },
      data: { riskLevel: dto.riskLevel, requiredCredentials: dto.requiredCredentials, safetyTips: tips },
      select: pick,
    });
    // How many professionals this leaves able to take the work: staff should see it before wondering why nobody answers.
    const [offering, qualified] = await this.coverage(categoryId, after.requiredCredentials);
    await this.audit.record({ actorId: staffId, action: 'catalog.controls_saved', entityType: 'ServiceCategory', entityId: categoryId, before, after });
    return { ...after, professionals: offering, holdingDocuments: qualified };
  }

  private async coverage(categoryId: string, required: string[]): Promise<[number, number]> {
    const base: Prisma.WorkerWhereInput = { activationStatus: 'ACTIVE', services: { some: { categoryId } } };
    const now = new Date();
    return Promise.all([
      this.prisma.worker.count({ where: base }),
      this.prisma.worker.count({ where: { ...base, AND: required.map((type) => ({ verifications: { some: { type: type as never, status: 'APPROVED', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } } })) } }),
    ]);
  }

  async saveQuestion(categoryId: string, staffId: string, dto: QuestionDto) {
    const category = await this.prisma.serviceCategory.findUnique({ where: { id: categoryId }, select: { issues: { select: { code: true } } } });
    if (!category) throw new NotFoundException('Category not found');
    if (dto.issueCode && !category.issues.some((i) => i.code === dto.issueCode)) throw new BadRequestException({ code: 'UNKNOWN_PROBLEM', message: 'That problem is not in this category.' });
    const choice = dto.type === 'SINGLE' || dto.type === 'MULTI';
    if (choice && (dto.options?.length ?? 0) < 2) throw new BadRequestException({ code: 'NEEDS_OPTIONS', message: 'Give at least two answers to choose from.' });
    if (choice && new Set(dto.options!.map((o) => o.value)).size !== dto.options!.length) throw new BadRequestException({ code: 'DUPLICATE_OPTION', message: 'Each answer needs its own value.' });
    const data = {
      type: dto.type, issueCode: dto.issueCode || null, label: json({ ...dto.label }), options: choice ? json(dto.options!.map((o) => ({ value: o.value, label: { ...o.label } }))) : Prisma.DbNull,
      required: dto.required ?? false, sortOrder: dto.sortOrder ?? 0, isActive: dto.isActive ?? true,
    };
    const key = { categoryId_key: { categoryId, key: dto.key } };
    const before = await this.prisma.serviceQuestion.findUnique({ where: key });
    const q = await this.prisma.serviceQuestion.upsert({ where: key, create: { categoryId, key: dto.key, ...data }, update: data });
    await this.audit.record({ actorId: staffId, action: 'catalog.question_saved', entityType: 'ServiceQuestion', entityId: q.id, before: before ?? undefined, after: q as object });
    return q;
  }

  areas() {
    return this.prisma.serviceArea.findMany({ orderBy: [{ countryCode: 'asc' }, { city: 'asc' }, { name: 'asc' }] });
  }

  private async areaData(dto: ServiceAreaDto) {
    const ids = [...new Set(dto.categoryIds ?? [])];
    if (ids.length && (await this.prisma.serviceCategory.count({ where: { id: { in: ids } } })) !== ids.length) {
      throw new BadRequestException({ code: 'UNKNOWN_CATEGORY', message: 'One of the services does not exist.' });
    }
    return { countryCode: dto.countryCode, name: dto.name.trim(), city: dto.city.trim(), latitude: dto.latitude, longitude: dto.longitude, radiusKm: dto.radiusKm, categoryIds: ids, isActive: dto.isActive ?? true };
  }

  async createArea(staffId: string, dto: ServiceAreaDto) {
    const area = await this.prisma.serviceArea.create({ data: await this.areaData(dto) });
    await this.audit.record({ actorId: staffId, action: 'config.area_created', entityType: 'ServiceArea', entityId: area.id, after: area as object });
    return area;
  }

  async updateArea(id: string, staffId: string, dto: ServiceAreaDto) {
    const before = await this.prisma.serviceArea.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Area not found');
    const area = await this.prisma.serviceArea.update({ where: { id }, data: await this.areaData(dto) });
    await this.audit.record({ actorId: staffId, action: 'config.area_updated', entityType: 'ServiceArea', entityId: id, before: before as object, after: area as object });
    return area;
  }

  /** Every SOS kind that sends someone, with the staff's rule or the built-in one. */
  async emergencyClasses() {
    const rows = await this.prisma.emergencyClass.findMany();
    return PROPERTY_KINDS.map((kind) => {
      const r = rows.find((x) => x.kind === kind);
      return { kind, builtIn: BUILT_IN_SOS[kind], categoryNames: r?.categoryNames ?? null, acceptSeconds: r?.acceptSeconds ?? null };
    });
  }

  private kind(kind: string): SosKind {
    if (!(PROPERTY_KINDS as string[]).includes(kind)) throw new NotFoundException('Unknown emergency');
    return kind as SosKind;
  }

  async saveEmergencyClass(kind: string, staffId: string, dto: EmergencyClassDto) {
    this.kind(kind);
    const found = await this.prisma.serviceCategory.findMany({ where: { name: { in: dto.categoryNames }, isActive: true }, select: { name: true } });
    if (found.length !== new Set(dto.categoryNames).size) throw new BadRequestException({ code: 'UNKNOWN_CATEGORY', message: 'Every service must exist and be shown.' });
    const before = await this.prisma.emergencyClass.findUnique({ where: { kind } });
    const data = { categoryNames: dto.categoryNames, acceptSeconds: dto.acceptSeconds ?? null, updatedById: staffId };
    const row = await this.prisma.emergencyClass.upsert({ where: { kind }, create: { kind, ...data }, update: data });
    await this.audit.record({ actorId: staffId, action: 'config.emergency_saved', entityType: 'EmergencyClass', entityId: kind, before: before ?? undefined, after: row as object });
    return row;
  }

  async resetEmergencyClass(kind: string, staffId: string) {
    this.kind(kind);
    const before = await this.prisma.emergencyClass.findUnique({ where: { kind } });
    if (before) {
      await this.prisma.emergencyClass.delete({ where: { kind } });
      await this.audit.record({ actorId: staffId, action: 'config.emergency_reset', entityType: 'EmergencyClass', entityId: kind, before: before as object });
    }
    return { kind, builtIn: BUILT_IN_SOS[this.kind(kind)] };
  }
}
