// Admin API client: real endpoints only. No tokens baked in, no fallback data.

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '');
if (!BASE) throw new Error('VITE_API_URL is not set. Copy apps/admin/.env.example to .env.');

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, unknown>;
  constructor(message: string, status: number, code?: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const REFRESH_KEY = 'trova_admin_refresh';
const DEVICE_KEY = 'trova_admin_device';
let accessToken: string | null = null; // memory only
let onExpired: (() => void) | null = null;

export const setExpiredHandler = (fn: (() => void) | null) => { onExpired = fn; };

function deviceId(): string {
  let id = sessionStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `web-${crypto.randomUUID()}`;
    sessionStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function hasStoredSession(): boolean {
  return !!sessionStorage.getItem(REFRESH_KEY);
}

async function toError(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  return new ApiError(body?.error?.message ?? 'Something went wrong', res.status, body?.error?.code, body?.error?.details);
}

function save(tokens: { token: string; refreshToken: string }) {
  accessToken = tokens.token;
  sessionStorage.setItem(REFRESH_KEY, tokens.refreshToken);
}

export function clearSession() {
  accessToken = null;
  sessionStorage.removeItem(REFRESH_KEY);
}

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = sessionStorage.getItem(REFRESH_KEY);
      if (!refreshToken) return false;
      const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
      if (!res.ok) { clearSession(); return false; }
      save(await res.json());
      return true;
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = () => fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...init.headers },
  });
  let res = await send();
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (await refresh()) res = await send();
    else onExpired?.();
  }
  if (!res.ok) throw await toError(res);
  return res.json();
}

export interface AdminUser { id: string; name: string; email: string | null; type: string }

async function post<T>(path: string, body: object): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw await toError(res);
  return res.json();
}
const device = () => ({ deviceId: deviceId(), deviceName: 'Admin web', platform: 'web' });

/**
 * Staff sign-in: password, then the authenticator code if already enrolled.
 * Throws ApiError with code TOTP_REQUIRED (ask for the code) or INVALID_CODE.
 */
export async function login(email: string, password: string, code?: string): Promise<AdminUser> {
  const body = await post<{ user: AdminUser; token: string; refreshToken: string }>('/auth/admin/login', { email, password, ...(code ? { code } : {}), ...device() });
  save(body);
  return body.user;
}

/** Start authenticator setup from Account settings (signed in). */
export const beginTotpEnable = () => request<{ secret: string; otpauthUrl: string }>('/auth/admin/totp/enable/start', { method: 'POST', body: '{}' });

/** Confirm authenticator setup from Account settings; recovery codes are shown once. */
export const confirmTotpEnable = (code: string) =>
  request<{ userId: string; recoveryCodes: string[] }>('/auth/admin/totp/enable', { method: 'POST', body: JSON.stringify({ code }) });

export async function restore(): Promise<AdminUser | null> {
  if (!hasStoredSession()) return null;
  if (!accessToken && !(await refresh())) return null;
  try {
    const me = await request<AdminUser>('/auth/me');
    return me.type === 'admin' ? me : null;
  } catch { return null; }
}

export async function logout() {
  try { await request('/auth/logout', { method: 'POST' }); } catch { /* already gone */ }
  clearSession();
}

// ── Domain calls ─────────────────────────────────────────────

export interface Stats { users: Record<string, number>; workers: Record<string, number>; jobs: Record<string, number>; openDisputes: number; pendingVerifications: number }
export const getStats = () => request<Stats>('/admin/v1/stats');

export interface CaseRow { id: string; type: string; status: string; createdAt: string; expiresAt: string | null; referenceMasked: string | null; worker: { id: string; activationStatus: string; user: { name: string; phone: string | null } } }
export const listCases = (f: { status?: string; type?: string; expiring?: 'true'; cursor?: string }) => request<Paged<CaseRow>>(`/admin/v1/verification-cases?${qs(f)}`);
export interface CaseDetail extends CaseRow { documents: { url: string }[]; worker: CaseRow['worker'] & { verifications: { id: string; type: string; status: string; reason: string | null }[] } }
export const getCase = (id: string) => request<CaseDetail>(`/admin/v1/verification-cases/${id}`);
/** The full ID number (permission verification.reveal). Every reveal is audited. */
export const revealReference = (id: string) => request<{ id: string; reference: string }>(`/admin/v1/verification-cases/${id}/reveal-reference`, { method: 'POST' });
export const decideCase = (id: string, decision: 'APPROVE' | 'REJECT' | 'NEEDS_INFO', reason?: string, expiresAt?: string) =>
  request<{ id: string; status: string }>(`/admin/v1/verification-cases/${id}/decision`, { method: 'POST', body: JSON.stringify({ decision, reason, expiresAt }) });

export interface DisputeRow { id: string; reason: string; description: string | null; status: string; resolution: string | null; createdAt: string; raisedBy: { name: string; type: string }; /** For a project dispute this describes the project. */ jobRequest: { id: string; customerName: string; status: string }; projectTitle?: string }
export const listDisputes = (f: { status?: string; category?: string; kind?: string; cursor?: string }) => request<Paged<DisputeRow>>(`/admin/v1/disputes?${qs(f)}`);

export interface Category { id: string; name: string; description: string | null; iconName: string | null; isActive: boolean; translations: Record<string, { name?: string }> | null; services: { id: string; name: string }[]; issues: { id: string; name: string }[] }
export const listCategories = () => request<Category[]>('/service-catalog/categories');

// ── Users ──────────────────────────────────────────────────
export interface SearchUserRow { id: string; name: string; phone: string | null; email: string | null; type: string; status: string; createdAt: string; worker?: { activationStatus: string } | null }
export const searchUsers = (f: { q?: string; type?: string; status?: string; cursor?: string }) => request<Paged<SearchUserRow>>(`/admin/v1/users?${qs(f)}`);
export const suspendUser = (id: string, reason: string) => request<{ status: string; cancelled: string[]; offersWithdrawn: number; activeBookings: { id: string; status: string; title: string | null }[] }>(`/admin/v1/users/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) });
/** Full contact details (permission pii.view). Every call is audited. */
export const revealContact = (id: string) => request<{ id: string; name: string; phone: string | null; email: string | null }>(`/admin/v1/users/${id}`);
export interface UserOverview {
  id: string; name: string; phone: string | null; email: string | null; type: string; status: string; createdAt: string; lastLoginAt: string | null;
  worker: null | {
    activationStatus: string; isVerified: boolean; rating: number | null; noShowCount: number;
    verifications: { id: string; type: string; status: string; createdAt: string; expiresAt: string | null }[];
    money: null | { ledgerBalance: number; currency: string; balanceBlocked: boolean };
  };
  jobCount: number;
  jobs: { id: string; title: string | null; status: string; createdAt: string }[];
  disputes: { id: string; reason: string; status: string; createdAt: string }[];
  incidents: { id: string; type: string; kind: string | null; severity: string; status: string; createdAt: string; reportedByThem: boolean }[];
  history: { id: string; action: string; actorId: string | null; after: { reason?: string } | null; createdAt: string }[];
}
export const getUserOverview = (id: string) => request<UserOverview>(`/admin/v1/users/${id}/overview`);

// ── Jobs ───────────────────────────────────────────────────
export interface AdminJobRow { id: string; status: string; createdAt: string; customerId: string; assignedWorkerId: string | null; category: { name: string } | null; customer: { name: string } | null; assignedWorker: { user: { name: string } } | null; delay?: string }
export const listJobs = (f: { status?: string; q?: string; delayed?: 'true'; cursor?: string }) => request<Paged<AdminJobRow>>(`/admin/v1/jobs?${qs(f)}`);
export const adminCancelJob = (id: string, reason: string) => request<{ success: boolean }>(`/admin/v1/jobs/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
export const noShowJob = (id: string, reason: string) => request(`/admin/v1/jobs/${id}/no-show`, { method: 'POST', body: JSON.stringify({ reason }) });

// ── Ledger ─────────────────────────────────────────────────
export interface LedgerRow { id: string; method: string; amount: number; currency: string; status: string; createdAt: string; jobRequest?: { id: string } }
export const listPayments = (skip: number = 0) => request<LedgerRow[]>(`/admin/v1/payments?skip=${skip}`);

/** For the live feed: the current access token, refreshed first if needed. */
export async function liveToken(): Promise<string | null> {
  if (!accessToken && !(await refresh())) return null;
  return accessToken;
}
export const API_BASE = BASE;

// ── Staff console (doc 27 F6) ───────────────────────────────
export interface Me { id: string; name: string; email: string | null; adminRoles: string[]; permissions: string[]; totpEnabledAt: string | null }
export const getMe = () => request<Me>('/admin/v1/me');
export const changePassword = (currentPassword: string, newPassword: string) =>
  request<{ success: boolean }>('/auth/password/change', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });

export interface Dashboard {
  range: { from: string; to: string }; users: Record<string, number>; workersOnline: number; jobsNow: Record<string, number>;
  requests: number; booked: number; fillRate: number | null; medianMinutesToFirstOffer: number | null;
  cancellations: Record<string, number>; openDisputes: number; openIncidents: number;
  platformRevenue: number; paymentFailures: { cardPayments: number; rejectedSettlements: number; disputedCash: number };
  gmv: { currency: string; amount: number; payments: number }[]; commissionOwed: { amount: number; workers: number }; commissionSettled: number;
}
export const getDashboard = (from?: string, to?: string) => request<Dashboard>(`/admin/v1/dashboard?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}`);

export interface Paged<T> { items: T[]; nextCursor: string | null }
const qs = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v); return p.toString(); };

export const getJobDetail = (id: string) => request<any>(`/admin/v1/jobs/${id}`);
export interface Transcript { participants: { id: string; name: string; type: string }[]; messages: { id: string; senderId: string | null; text: string | null; imageUrl: string | null; isSystem: boolean; isFlagged: boolean; createdAt: string }[] }
export const getTranscript = (id: string) => request<Transcript>(`/admin/v1/jobs/${id}/transcript`);
export const reassignJob = (id: string, reason: string) => request(`/admin/v1/jobs/${id}/reassign`, { method: 'POST', body: JSON.stringify({ reason }) });
export const reactivateUser = (id: string, reason: string) => request(`/admin/v1/users/${id}/reactivate`, { method: 'POST', body: JSON.stringify({ reason }) });

export interface StaffRow { id: string; name: string; email: string | null; status: string; adminRoles: string[]; totpEnabledAt: string | null; lastLoginAt: string | null; createdAt?: string }
export interface RbacRole { id: string; description: string; permissions: string[] }
export interface RbacCatalog { roles: RbacRole[]; permissions: string[] }
export const getRbac = () => request<RbacCatalog>('/admin/v1/rbac');
export const listStaff = () => request<StaffRow[]>('/admin/v1/staff');
export const createStaff = (email: string, name: string, roles: string[]) => request<{ id: string; temporaryPassword: string }>('/admin/v1/staff', { method: 'POST', body: JSON.stringify({ email, name, roles }) });
export const setStaffRoles = (id: string, roles: string[]) => request(`/admin/v1/staff/${id}/roles`, { method: 'PATCH', body: JSON.stringify({ roles }) });
export const resetStaff2fa = (id: string, reason: string) => request(`/admin/v1/staff/${id}/reset-2fa`, { method: 'POST', body: JSON.stringify({ reason }) });
export const suspendStaff = (id: string, reason: string) => request<{ id: string; status: string }>(`/admin/v1/staff/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) });
export const reactivateStaff = (id: string, reason: string) => request<{ id: string; status: string }>(`/admin/v1/staff/${id}/reactivate`, { method: 'POST', body: JSON.stringify({ reason }) });

export interface AuditRow { id: string; actorId: string | null; action: string; entityType: string; entityId: string | null; before: unknown; after: unknown; createdAt: string }
export const getAudit = (f: { actorId?: string; entityType?: string; entityId?: string; action?: string; from?: string; to?: string; cursor?: string }) => request<Paged<AuditRow>>(`/admin/v1/audit?${qs(f)}`);

export interface IncidentRow { id: string; type: string; kind: string | null; severity: string; status: string; description: string | null; createdAt: string; contactsAlertStatus: string | null; latitude: number | null; longitude: number | null; reporter: { id: string; name: string; type: string }; jobRequest: { id: string; title: string | null; status: string } | null }
export const listIncidents = (f: { status?: string; type?: string; cursor?: string }) => request<Paged<IncidentRow>>(`/admin/v1/safety/incidents?${qs(f)}`);
export const getIncident = (id: string) => request<Omit<IncidentRow, 'reporter'> & { timeline: { id: string; at: string; what: string; detail: string | null }[]; reporter: IncidentRow['reporter'] & { phone: string | null }; target: { id: string; name: string; type: string; status: string } | null; notes: { id: string; authorId: string; text: string; createdAt: string }[] }>(`/admin/v1/safety/incidents/${id}`);
export const escalateIncident = (id: string, reason: string) => request(`/admin/v1/safety/incidents/${id}/escalate`, { method: 'POST', body: JSON.stringify({ reason }) });
export const updateIncident = (id: string, body: { status?: string; note?: string }) => request(`/admin/v1/safety/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

export const listPaymentsFiltered = (f: { status?: string; cursor?: string }) => request<Paged<any>>(`/admin/v1/finance/payments?${qs(f)}`);
export interface BalanceRow { id: string; ledgerBalance: number; owedSince: string | null; balanceBlocked: boolean; currency: string; user: { name: string; countryCode?: string | null } }
export const listBalances = (direction: 'owes' | 'owed' = 'owes') => request<BalanceRow[]>(`/admin/v1/finance/balances?direction=${direction}`);
export interface ProjectPaymentRow {
  id: string; method: string; amount: number; currency: string; status: string; commission: number | null; refundedAmount: number; createdAt: string; workerName: string | null;
  milestone: { id: string; title: string; status: string; project: { id: string; title: string; customer: { name: string } } };
}
export const listProjectPayments = (f: { status?: string; cursor?: string }) => request<Paged<ProjectPaymentRow>>(`/admin/v1/finance/project-payments?${qs(f)}`);
export const workerLedger = (id: string) => request<any[]>(`/admin/v1/finance/workers/${id}/ledger`);
export const adjustLedger = (id: string, amount: number, note: string, idempotencyKey: string) => request(`/admin/v1/finance/workers/${id}/adjustments`, { method: 'POST', body: JSON.stringify({ amount, note, idempotencyKey }) });
export interface SettlementRow { id: string; workerId: string; amount: number; currency: string; rail: string; reference: string; status: string; createdAt: string; worker: { ledgerBalance: number; user: { name: string } } }
export const listSettlements = (status = 'PENDING') => request<SettlementRow[]>(`/admin/v1/settlements?status=${status}`);
export const decideSettlement = (id: string, approve: boolean, note?: string) => request(`/admin/v1/settlements/${id}/${approve ? 'confirm' : 'reject'}`, { method: 'POST', body: JSON.stringify(note ? { note } : {}) });

export const getDisputeDetail = (id: string) => request<any>(`/admin/v1/disputes/${id}`);
export const getDisputeTranscript = (id: string) => request<Transcript>(`/admin/v1/disputes/${id}/transcript`);
export const resolveDispute = (id: string, body: { status: string; resolution?: string; paymentOutcome?: 'CONFIRM' | 'VOID'; stageOutcome?: 'RELEASE' | 'REFUND' | 'RESUME'; ledgerAdjustment?: { amount: number; note: string } }) =>
  request(`/admin/v1/disputes/${id}/resolve`, { method: 'PATCH', body: JSON.stringify(body) });

export const reviewQueue = (hidden = false) => request<any[]>(`/admin/v1/moderation/reviews${hidden ? '?hidden=true' : ''}`);
export const moderateReview = (id: string, action: 'HIDE' | 'RESTORE' | 'DISMISS', note?: string) => request(`/admin/v1/moderation/reviews/${id}`, { method: 'POST', body: JSON.stringify({ action, note }) });

export interface AdminIssue { id: string; code: string; name: string; translations: Record<string, { name?: string }> | null; isActive: boolean }
export interface AdminCategory { id: string; name: string; isActive: boolean; sortOrder: number; riskLevel: string; requiredCredentials: string[]; safetyTips: Record<string, string> | null; questions: AdminQuestion[]; translations: Record<string, { name?: string }> | null; services: { id: string; name: string; isActive: boolean; sortOrder: number; description: string | null; translations: Record<string, { name?: string }> | null }[]; issues: AdminIssue[] }
export const adminCatalog = () => request<AdminCategory[]>('/admin/v1/catalog/categories');
export const updateCategoryContent = (id: string, body: { translations?: Record<string, { name?: string }>; isActive?: boolean; sortOrder?: number }) => request(`/admin/v1/catalog/categories/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
export const saveIssue = (categoryId: string, body: { code: string; name: string; translations?: Record<string, { name?: string }>; isActive?: boolean }) => request(`/admin/v1/catalog/categories/${categoryId}/issues`, { method: 'PUT', body: JSON.stringify(body) });
export interface PriceBand { id: string; categoryId: string; issueCode: string | null; city: string; currency: string; minMinor: number; maxMinor: number; approved: boolean }
export const listPriceBands = () => request<PriceBand[]>('/admin/v1/catalog/price-bands');
export const savePriceBand = (b: Omit<PriceBand, 'id'>) => request<PriceBand>('/admin/v1/catalog/price-bands', { method: 'PUT', body: JSON.stringify(b) });

export interface CountryConfig {
  countryCode: string; currency: string; version: number;
  commission: { rateBps: number; minMinor: number; maxMinor: number };
  cashLimits: { softMinor: number; hardMinor: number; maxDaysOwed: number };
  settlementRails: { id: string; label: string; account: string | null }[];
  tax: { rateBps: number; label: string };
  emergencyNumbers: { label: string; number: string }[];
  versions: { version: number; editedById: string | null; createdAt: string }[];
}
export const getCountryConfig = (code = 'PK') => request<CountryConfig>(`/admin/v1/config/countries/${code}`);
export const saveCountryConfig = (code: string, c: Pick<CountryConfig, 'commission' | 'cashLimits' | 'settlementRails' | 'emergencyNumbers' | 'tax'> & { baseVersion: number }) =>
  request<CountryConfig>(`/admin/v1/config/countries/${code}`, { method: 'PUT', body: JSON.stringify(c) });
export interface FlagRule {
  when: { countries?: string[]; cities?: string[]; categories?: string[]; userTypes?: string[]; userIds?: string[]; signedUpAfter?: string; signedUpBefore?: string };
  percent?: number;
  value: boolean;
}
export interface Flag { key: string; description: string; value: unknown; setByStaff: boolean; rules: FlagRule[]; version: number }
export const saveFlagRules = (key: string, rules: FlagRule[], baseVersion: number) => request(`/admin/v1/config/flags/${key}/rules`, { method: 'PUT', body: JSON.stringify({ rules, baseVersion }) });
export const previewFlag = (key: string, f: { userId: string; city?: string; category?: string }) => request<{ value: boolean; matchedRule: number | null }>(`/admin/v1/config/flags/${key}/preview?${qs(f)}`);
export const listFlags = () => request<Flag[]>('/admin/v1/config/flags');
export const setFlag = (key: string, value: boolean) => request(`/admin/v1/config/flags/${key}`, { method: 'PUT', body: JSON.stringify({ value }) });

/** Money: integer minor units (2 decimals for PKR) <-> what staff type. */
export const toMajor = (minor: number) => (minor / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 });
export const money = (minor: number, currency = 'PKR') => `${currency} ${toMajor(minor)}`;
export const parseMajor = (s: string): number | null => { const v = Number(String(s).replace(/,/g, '')); return Number.isFinite(v) ? Math.round(v * 100) : null; };

export const createCategory = (body: { name: string; description?: string }) => request<{ id: string; name: string }>('/admin/v1/catalog/categories', { method: 'POST', body: JSON.stringify(body) });
export const addService = (categoryId: string, body: { name: string; translations?: Record<string, { name?: string }>; sortOrder?: number }) => request(`/admin/v1/catalog/categories/${categoryId}/services`, { method: 'POST', body: JSON.stringify(body) });
export const updateService = (id: string, body: { name?: string; translations?: Record<string, { name?: string }>; sortOrder?: number; isActive?: boolean }) => request(`/admin/v1/catalog/services/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

export interface CountryItem { code: string; name: string; enabled: boolean }
export const listCountries = () => request<CountryItem[]>('/config/countries');

export interface Health { status: 'ok' | 'degraded' | 'down'; checks: Record<string, { ok: boolean; detail?: string }> }
/** Readiness answers 503 with the same body when the database is down. */
export async function getHealth(): Promise<Health> {
  const res = await fetch(`${BASE}/health/ready`);
  const body = await res.json().catch(() => null);
  if (!body?.checks) throw new ApiError('The health check did not answer', res.status);
  return body;
}

export interface DueRecurringJob { id: string; nextExecutionDate: string; frequency?: string; service: { name: string } | null; property: { id: string; userId: string } }
export const listDueRecurring = () => request<DueRecurringJob[]>('/admin/v1/recurring-jobs/due');

// ── Projects ───────────────────────────────────────────────
export interface ProjectRow {
  id: string; title: string; status: string; paymentMode: string; currency: string; agreedAmount: number | null; city: string | null; area: string | null; createdAt: string; hiddenAt: string | null;
  customer: { name: string }; awardedWorker: { user: { name: string } } | null; category: { name: string }; _count: { bids: number; disputes: number };
}
export const listProjects = (f: { status?: string; hidden?: 'true'; q?: string; cursor?: string }) => request<Paged<ProjectRow>>(`/admin/v1/projects?${qs(f)}`);
export interface ProjectDetail extends Omit<ProjectRow, '_count' | 'awardedWorker'> {
  description: string; workType: string; propertyType: string; budgetMin: number | null; budgetMax: number | null; photos: string[]; cancelReason: string | null; hiddenReason: string | null;
  customer: { id: string; name: string }; awardedWorker: { id: string; user: { name: string } } | null;
  milestones: { id: string; title: string; amount: number; status: string; submittedNote: string | null; payments: { id: string; method: string; status: string; amount: number; commission: number | null }[] }[];
  bids: { id: string; totalAmount: number; durationDays: number; status: string; note: string | null; worker: { user: { name: string } } }[];
  disputes: { id: string; reason: string; status: string; createdAt: string }[];
}
export const getProject = (id: string) => request<ProjectDetail>(`/admin/v1/projects/${id}`);
export const getProjectTranscript = (id: string) => request<Transcript>(`/admin/v1/projects/${id}/transcript`);
export const projectAction = (id: string, action: 'cancel' | 'hide' | 'unhide', reason: string) => request(`/admin/v1/projects/${id}/${action}`, { method: 'POST', body: JSON.stringify({ reason }) });

// ── Finance: money out and back (finance.settle / finance.adjust) ──
const post_ = <T,>(path: string, body: object) => request<T>(path, { method: 'POST', body: JSON.stringify(body) });
export interface PayoutRow { id: string; workerId: string; amount: number; currency: string; rail: string; reference: string; status: string; failReason: string | null; createdAt: string; worker: { user: { name: string } } }
export const listPayouts = (f: { status?: string; cursor?: string }) => request<Paged<PayoutRow>>(`/admin/v1/finance/payouts?${qs(f)}`);
export const recordPayout = (workerId: string, body: { amount: number; rail: string; reference: string; idempotencyKey: string }) => post_(`/admin/v1/finance/workers/${workerId}/payouts`, body);
export const failPayout = (id: string, reason: string) => post_(`/admin/v1/finance/payouts/${id}/fail`, { reason });

type PaymentContext = { id: string; amount: number; status: string; milestone: { title: string; project: { title: string; customer: { name: string } } } };
export interface RefundRow { id: string; amount: number; currency: string; reason: string; status: string; afterRelease: boolean; lastError: string | null; createdAt: string; projectPayment: PaymentContext }
export const listRefunds = (f: { status?: string; cursor?: string }) => request<Paged<RefundRow>>(`/admin/v1/finance/refunds?${qs(f)}`);
export const refundPayment = (paymentId: string, body: { amount: number; reason: string; idempotencyKey: string }) => post_<{ status: string }>(`/admin/v1/finance/project-payments/${paymentId}/refunds`, body);

export interface ChargebackRow { id: string; amount: number; currency: string; reason: string; evidence: string | null; status: string; chargedProfessional: boolean; decisionNote: string | null; createdAt: string; projectPayment: PaymentContext }
export const listChargebacks = (f: { status?: string; cursor?: string }) => request<Paged<ChargebackRow>>(`/admin/v1/finance/chargebacks?${qs(f)}`);
export const logChargeback = (paymentId: string, body: { amount: number; reason: string; evidence?: string }) => post_(`/admin/v1/finance/project-payments/${paymentId}/chargebacks`, body);
export const decideChargeback = (id: string, body: { status: 'WON' | 'LOST'; chargeProfessional?: boolean; note: string }) => post_(`/admin/v1/finance/chargebacks/${id}/decide`, body);

export interface Reconciliation {
  range: { from: string; to: string }; totals: Record<string, number>; ledger: Record<string, number>; truncated: boolean;
  mismatches: { kind: string; entity: string; id: string; expected: number | null; actual: number | null; message: string }[];
}
export const getReconciliation = (from: string, to: string) => request<Reconciliation>(`/admin/v1/finance/reconciliation?${qs({ from, to })}`);

// ── Marketplace controls ──
export interface AdminQuestion { id: string; key: string; type: string; issueCode: string | null; label: Record<string, string>; options: { value: string; label: Record<string, string> }[] | null; required: boolean; sortOrder: number; isActive: boolean }
export const setCategoryControls = (id: string, body: { riskLevel: string; requiredCredentials: string[]; safetyTips: Record<string, string> }) =>
  request<{ professionals: number; holdingDocuments: number }>(`/admin/v1/catalog/categories/${id}/controls`, { method: 'PATCH', body: JSON.stringify(body) });
export const saveQuestion = (categoryId: string, body: Omit<AdminQuestion, 'id' | 'issueCode' | 'options'> & { issueCode?: string; options?: AdminQuestion['options'] }) =>
  request(`/admin/v1/catalog/categories/${categoryId}/questions`, { method: 'PUT', body: JSON.stringify(body) });
export interface ServiceArea { id: string; countryCode: string; name: string; city: string; latitude: number; longitude: number; radiusKm: number; categoryIds: string[]; isActive: boolean }
export const listAreas = () => request<ServiceArea[]>('/admin/v1/config/service-areas');
export const saveArea = (id: string | undefined, body: Omit<ServiceArea, 'id'>) => request(`/admin/v1/config/service-areas${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
export interface EmergencyClass { kind: string; builtIn: string; categoryNames: string[] | null; acceptSeconds: number | null }
export const listEmergencyClasses = () => request<EmergencyClass[]>('/admin/v1/config/emergency-classes');
export const saveEmergencyClass = (kind: string, body: { categoryNames: string[]; acceptSeconds?: number }) => request(`/admin/v1/config/emergency-classes/${kind}`, { method: 'PUT', body: JSON.stringify(body) });
export const resetEmergencyClass = (kind: string) => request(`/admin/v1/config/emergency-classes/${kind}`, { method: 'DELETE' });

// ── AI operations ──
export interface AiUsageRow { group: string; calls: number; valid: number; schemaFailures: number; errors: number; p50Ms: number; p95Ms: number; inputTokens: number; outputTokens: number; costMicros: number | null; unpricedCalls: number; safetyFlags: number; compared: number; overridden: number }
export const getAiUsage = (from: string, to: string, groupBy: string) => request<{ rows: AiUsageRow[] }>(`/admin/v1/ai/usage?${qs({ from, to, groupBy })}`);
export const getAiHelpers = () => request<{ enabled: boolean }>('/admin/v1/ai/helpers');
export interface AiDraft { draft: string; note: string }
export const summariseIncident = (id: string) => request<AiDraft>(`/admin/v1/ai/incidents/${id}/summary`, { method: 'POST' });
export const summariseDispute = (id: string) => request<AiDraft>(`/admin/v1/ai/disputes/${id}/summary`, { method: 'POST' });
export const getAnomalies = () => request<{ items: { metric: string; latest: number; usual: number }[] }>('/admin/v1/ai/anomalies');
export const explainAnomaly = (metric: string) => request<AiDraft>('/admin/v1/ai/anomalies/explain', { method: 'POST', body: JSON.stringify({ metric }) });
export interface Signal { id: string; kind: string; userId: string; detail: Record<string, unknown>; status: string; dismissNote: string | null; firstSeenAt: string; lastSeenAt: string; user: { name: string; type: string; status: string } | null }
export const listSignals = (f: { status?: string; cursor?: string }) => request<Paged<Signal>>(`/admin/v1/ai/signals?${qs(f)}`);
export const runSignals = () => request<{ found: number }>('/admin/v1/ai/signals/run', { method: 'POST' });
export const dismissSignal = (id: string, reason: string) => request(`/admin/v1/ai/signals/${id}/dismiss`, { method: 'POST', body: JSON.stringify({ reason }) });
