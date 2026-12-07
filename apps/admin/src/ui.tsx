import { useState, type ReactNode } from 'react';
import { ApiError, type Transcript } from './api';
import { useDialog } from './dialog';

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Could not reach the server.');

export function Loading() { return <div className="state-box">Loading…</div>; }
export function Failed({ message, retry }: { message: string; retry: () => void }) {
  return <div className="state-box"><p>{message}</p><button className="btn btn-primary" onClick={retry}>Try again</button></div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div className="page-header-copy">
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-header-actions">{actions}</div> : null}
    </div>
  );
}

const TONE: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  COMPLETED: 'success', CONFIRMED: 'success', RESOLVED: 'success', ACTIVE: 'success', APPROVED: 'success', PUBLISHED: 'success',
  CANCELLED: 'danger', DISPUTED: 'danger', SUSPENDED: 'danger', LIFE_THREATENING: 'danger', FAILED: 'danger', HIDDEN: 'danger', REJECTED: 'danger', VOIDED: 'danger', BLOCKED: 'danger', CRITICAL: 'danger', HIGH: 'danger', DELETED: 'danger',
  OPEN: 'warning', PENDING: 'warning', MARKED_BY_WORKER: 'warning', INVESTIGATING: 'warning', IN_REVIEW: 'warning',
  customer: 'info', worker: 'info', admin: 'neutral',
};

export function Badge({ value }: { value: string | null | undefined }) {
  if (!value) return null;
  const tone = TONE[value] ?? 'info';
  return <span className={`badge badge-tone-${tone}`}>{value.replace(/_/g, ' ').toLowerCase()}</span>;
}

export const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '–');

/** A button that asks for a reason (required for every staff action that changes something). */
export function ReasonButton({ label, ask, onConfirm, danger, disabled }: { label: string; ask: string; onConfirm: (reason: string) => Promise<unknown>; danger?: boolean; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const dialog = useDialog();
  return (
    <button className={`btn btn-sm ${danger ? 'btn-danger' : 'btn-ghost'}`} disabled={busy || disabled}
      onClick={async () => {
        const reason = await dialog.reason({ title: label, label: ask, confirmLabel: label, danger });
        if (!reason) return;
        setBusy(true);
        try { await onConfirm(reason); } catch (e) { await dialog.notice({ title: 'That did not work', body: errText(e) }); } finally { setBusy(false); }
      }}>{busy ? '…' : label}</button>
  );
}

export function LoadMore({ list }: { list: { hasMore: boolean; more: () => void; loadingMore: boolean; moreError?: string } }) {
  return (
    <>
      {list.hasMore ? <button className="btn btn-ghost" disabled={list.loadingMore} onClick={list.more}>{list.loadingMore ? 'Loading…' : 'Load more'}</button> : null}
      {list.moreError ? <p className="form-error" role="alert">{list.moreError}</p> : null}
    </>
  );
}

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="card glass-panel section-card">
      <div className="section-header"><h2 className="section-title">{title}</h2>{actions}</div>
      {children}
    </div>
  );
}

export function Stat({ title, value, sub }: { title: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat-card">
      <div className="stat-content">
        <p className="stat-title">{title}</p>
        <div className="stat-value-row"><h3 className="stat-value">{value}</h3></div>
        {sub ? <p className="text-muted stat-sub">{sub}</p> : null}
      </div>
    </div>
  );
}

/** A chat that staff may read: loaded only when asked, because reading it is recorded. */
export function ChatSection({ load }: { load: () => Promise<Transcript> }) {
  const [chat, setChat] = useState<Transcript | null>(null);
  const [err, setErr] = useState<string | undefined>();
  const name = (uid: string | null) => chat?.participants.find((p) => p.id === uid)?.name ?? (uid ? 'Unknown' : 'Fixli');
  return (
    <Section title="Chat" actions={!chat ? <button className="btn btn-ghost btn-sm" onClick={async () => { setErr(undefined); try { setChat(await load()); } catch (e) { setErr(errText(e)); } }}>Show chat (recorded in the audit log)</button> : null}>
      {err ? <p className="form-error">{err}</p> : null}
      {chat && !chat.messages.length ? <p className="text-muted">No messages.</p> : null}
      {chat?.messages.map((m) => (
        <p key={m.id} className="chat-line">
          <span className="text-muted">{when(m.createdAt)} · {m.isSystem ? 'Fixli' : name(m.senderId)}:</span> {m.text}{m.imageUrl ? <a href={m.imageUrl} target="_blank" rel="noreferrer"> [photo]</a> : null}{m.isFlagged ? <strong className="chat-flag"> (contact info)</strong> : null}
        </p>
      ))}
    </Section>
  );
}
