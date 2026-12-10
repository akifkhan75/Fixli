import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { Answered, checkAnswers, inServiceArea, missingCredentials, Question, Tr } from './rules';

/** One place that applies the marketplace controls, so matching, prices and projects agree. */
@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * SQL: worker `w` may take work of this category. Required documents are approved and in date
   * (unless the request skips them: gas and water SOS); HIGH risk also needs the verified badge
   * and no unresolved safety report about them.
   */
  static qualifiedSql(categoryId: string, opts: { skipDocuments?: boolean } = {}): Prisma.Sql {
    const documents = opts.skipDocuments ? Prisma.empty : Prisma.sql`
        AND NOT EXISTS (
          SELECT 1 FROM unnest(c."requiredCredentials") AS req(type)
          WHERE NOT EXISTS (
            SELECT 1 FROM "VerificationCase" v WHERE v."workerId" = w.id AND v.type = req.type AND v.status = 'APPROVED'
              AND (v."expiresAt" IS NULL OR v."expiresAt" > (now() AT TIME ZONE 'UTC'))))`;
    return Prisma.sql`EXISTS (
      SELECT 1 FROM "ServiceCategory" c WHERE c.id = ${categoryId}${documents}
        AND (c."riskLevel" <> 'HIGH' OR (w."isVerified" AND NOT EXISTS (
          SELECT 1 FROM "Incident" i WHERE i."targetId" = w.id AND i.status <> 'RESOLVED'))))`;
  }

  /** The same rule for one professional, with a reason they can act on. */
  async assertQualified(workerId: string, categoryId: string | null | undefined, opts: { skipDocuments?: boolean } = {}): Promise<void> {
    if (!categoryId) return;
    const c = await this.prisma.serviceCategory.findUnique({ where: { id: categoryId }, select: { requiredCredentials: true, riskLevel: true } });
    if (!c) return;
    const required = opts.skipDocuments ? [] : c.requiredCredentials;
    if (!required.length && c.riskLevel !== 'HIGH') return;
    const w = await this.prisma.worker.findUnique({ where: { id: workerId }, select: { isVerified: true, verifications: { select: { type: true, status: true, expiresAt: true } } } });
    const missing = missingCredentials(required, w?.verifications ?? []);
    if (missing.length) {
      throw new ForbiddenException({ code: 'CREDENTIAL_REQUIRED', message: 'This work needs a document you have not had approved. See Documents.', details: { missing } });
    }
    if (c.riskLevel === 'HIGH' && (!w?.isVerified || (await this.prisma.incident.count({ where: { targetId: workerId, status: { not: 'RESOLVED' } } })))) {
      throw new ForbiddenException({ code: 'NOT_FOR_HIGH_RISK', message: 'This work is not open to you at the moment. Please contact support.' });
    }
  }

  async assertServiceArea(countryCode: string | null | undefined, place: { latitude?: number | null; longitude?: number | null; city?: string | null }, categoryId: string): Promise<void> {
    const areas = await this.prisma.serviceArea.findMany({ where: { countryCode: (countryCode ?? 'PK').toUpperCase(), isActive: true } });
    if (!inServiceArea(areas, place, categoryId)) {
      throw new BadRequestException({ code: 'OUTSIDE_SERVICE_AREA', message: 'Trova does not offer this service at that place yet.' });
    }
  }

  /**
   * Answers are checked only when the app sends them: older app builds and requests already
   * waiting to be sent have none, and must still go through.
   */
  async answers(categoryId: string, issueCodes: string[], given: Record<string, unknown> | undefined): Promise<Answered[] | undefined> {
    if (given === undefined) return undefined;
    const rows = await this.prisma.serviceQuestion.findMany({ where: { categoryId, isActive: true }, orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }] });
    return checkAnswers(rows.map((r) => ({ ...r, label: r.label as Tr, options: r.options as Question['options'] })), issueCodes, given);
  }

  /** The category for an SOS and the time to accept: the staff's class, else the built-in rule. */
  async emergency(kind: string, fallbackCategory: string): Promise<{ categoryId: string; acceptSeconds: number | null } | null> {
    const rule = await this.prisma.emergencyClass.findUnique({ where: { kind } });
    // SOS must never depend on configuration being right: any gap falls back.
    const names = [...(rule?.categoryNames ?? []), fallbackCategory];
    const found = await this.prisma.serviceCategory.findMany({ where: { name: { in: names } }, select: { id: true, name: true, isActive: true } });
    const pick = (rule?.categoryNames ?? []).map((n) => found.find((c) => c.name === n && c.isActive)).find(Boolean) ?? found.find((c) => c.name === fallbackCategory);
    return pick ? { categoryId: pick.id, acceptSeconds: rule?.acceptSeconds ?? null } : null;
  }
}
