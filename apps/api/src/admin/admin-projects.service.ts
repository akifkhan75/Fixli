import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { routes } from '@fixli/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { NotificationService } from '../notifications/notifications.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ProjectsService } from '../projects/projects.service';
import { ProjectMatchingService } from '../projects/project-matching.service';
import { AdminConsoleService } from './admin-console.service';
import { ProjectListQuery } from './dto/console.dto';

/** Staff view of projects (doc 30 known limit): list, look, cancel, hide from professionals. */
@Injectable()
export class AdminProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationService,
    private readonly realtime: RealtimeService,
    private readonly projects: ProjectsService,
    private readonly matching: ProjectMatchingService,
    private readonly console: AdminConsoleService,
  ) {}

  async list(q: ProjectListQuery) {
    const take = 50;
    const search = q.q?.trim();
    const where: Prisma.ProjectWhereInput = {
      ...(q.status ? { status: q.status as Prisma.ProjectWhereInput['status'] } : {}),
      ...(q.hidden ? { hiddenAt: { not: null } } : {}),
      ...(search ? { OR: [{ id: { endsWith: search } }, { title: { contains: search, mode: 'insensitive' } }, { customer: { name: { contains: search, mode: 'insensitive' } } }] } : {}),
    };
    const rows = await this.prisma.project.findMany({
      where,
      select: {
        id: true, title: true, status: true, paymentMode: true, currency: true, agreedAmount: true, city: true, area: true, createdAt: true, hiddenAt: true,
        customer: { select: { name: true } }, awardedWorker: { select: { user: { select: { name: true } } } }, category: { select: { name: true } },
        _count: { select: { bids: true, disputes: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    return { items: rows.slice(0, take), nextCursor: rows.length > take ? rows[take - 1].id : null };
  }

  /** Never the exact address, and never a payment page address. */
  async detail(id: string) {
    const p = await this.prisma.project.findUnique({
      where: { id },
      select: {
        id: true, title: true, description: true, workType: true, propertyType: true, status: true, paymentMode: true, currency: true, budgetMin: true, budgetMax: true,
        agreedAmount: true, city: true, area: true, photoKeys: true, createdAt: true, publishedAt: true, awardedAt: true, completedAt: true, cancelReason: true, hiddenAt: true, hiddenReason: true,
        category: { select: { name: true } },
        customer: { select: { id: true, name: true } },
        awardedWorker: { select: { id: true, user: { select: { name: true } } } },
        milestones: { orderBy: { position: 'asc' }, select: { id: true, title: true, amount: true, status: true, submittedNote: true, payments: { orderBy: { createdAt: 'desc' }, select: { id: true, method: true, status: true, amount: true, commission: true, paidAt: true, releasedAt: true, refundedAt: true } } } },
        bids: { orderBy: { createdAt: 'asc' }, select: { id: true, totalAmount: true, durationDays: true, status: true, note: true, worker: { select: { user: { select: { name: true } } } } } },
        disputes: { orderBy: { createdAt: 'desc' }, select: { id: true, reason: true, status: true, createdAt: true } },
      },
    });
    if (!p) throw new NotFoundException('Project not found');
    const { photoKeys, ...rest } = p;
    return { ...rest, photos: await Promise.all(photoKeys.map((k) => this.storage.signedUrlForKey(k, 300))) };
  }

  transcript(id: string, staffId: string) {
    return this.console.projectTranscript(id, staffId);
  }

  async cancel(id: string, staffId: string, reason: string) {
    const out = await this.projects.cancelByStaff(staffId, id, reason);
    await this.audit.record({ actorId: staffId, action: 'project.cancelled_by_staff', entityType: 'Project', entityId: id, before: { status: out.was }, after: { status: out.status, reason } });
    return { id, status: out.status };
  }

  /** Hidden: professionals can't see it, price it or be hired on it. The customer is told why. */
  async hide(id: string, staffId: string, reason: string) {
    const r = await this.prisma.project.updateMany({ where: { id, hiddenAt: null, status: { in: ['DRAFT', 'OPEN'] } }, data: { hiddenAt: new Date(), hiddenReason: reason.trim() } });
    const p = await this.must(id);
    if (!r.count) throw new ConflictException({ code: 'CANNOT_HIDE', message: 'Only a project that is not hired yet, and not already hidden, can be hidden.' });
    await this.audit.record({ actorId: staffId, action: 'project.hidden', entityType: 'Project', entityId: id, after: { reason } });
    await this.notifications.notify({ type: 'project.hidden', userIds: [p.customerId], eventKey: `project.hidden:${id}:${Date.now()}`, params: { title: p.title, reason: reason.trim() }, data: { url: routes.customerProject(id), projectId: id } });
    this.realtime.emitToUsers([p.customerId], 'project.updated', { projectId: id });
    return { id, hidden: true };
  }

  async unhide(id: string, staffId: string, reason: string) {
    await this.must(id);
    const r = await this.prisma.project.updateMany({ where: { id, hiddenAt: { not: null } }, data: { hiddenAt: null, hiddenReason: null } });
    if (!r.count) throw new ConflictException({ code: 'NOT_HIDDEN', message: 'This project is not hidden.' });
    await this.audit.record({ actorId: staffId, action: 'project.unhidden', entityType: 'Project', entityId: id, after: { reason } });
    const p = await this.must(id);
    await this.matching.invite(id);
    this.realtime.emitToUsers([p.customerId], 'project.updated', { projectId: id });
    return { id, hidden: false };
  }

  private async must(id: string) {
    const p = await this.prisma.project.findUnique({ where: { id }, select: { customerId: true, title: true } });
    if (!p) throw new NotFoundException('Project not found');
    return p;
  }
}
