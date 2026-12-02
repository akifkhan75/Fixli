import { useState, type ReactNode } from 'react';
import { ApiError, type Transcript } from './api';
import { useDialog } from './dialog';

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Could not reach the server.');

export function Loading() { return <div className="state-box">Loading…</div>; }
export function Failed({ message, retry }: { message: string; retry: () => void }) {
  return <div className="state-box"><p>{message}</p><button className="btn btn-primary" onClick={retry}>Try again</button></div>;
}

const TONE: Record<string, string> = {
  COMPLETED: 'var(--success)', CONFIRMED: 'var(--success)', RESOLVED: 'var(--success)', ACTIVE: 'var(--success)', APPROVED: 'var(--success)', PUBLISHED: 'var(--success)',
  CANCELLED: 'var(--danger)', DISPUTED: 'var(--danger)', SUSPENDED: 'var(--danger)', LIFE_THREATENING: 'var(--danger)', FAILED: 'var(--danger)', HIDDEN: 'var(--danger)', REJECTED: 'var(--danger)', VOIDED: 'var(--danger)', BLOCKED: 'var(--danger)', CRITICAL: 'var(--danger)', HIGH: 'var(--danger)',
  OPEN: 'var(--warning)', PENDING: 'var(--warning)', MARKED_BY_WORKER: 'var(--warning)', INVESTIGATING: 'var(--warning)', IN_REVIEW: 'var(--warning)',
};
export function Badge({ value }: { value: string | null | undefined }) {
  if (!value) return null;
  return <span className="badge" style={{ backgroundColor: TONE[value] ?? 'var(--info)' }}>{value.replace(/_/g, ' ').toLowerCase()}</span>;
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
    <div className="card glass-panel" style={{ marginBottom: 20 }}>
      <div className="page-header" style={{ marginBottom: 12 }}><h2 style={{ fontSize: '1.1rem', margin: 0 }}>{title}</h2>{actions}</div>
      {children}
    </div>
  );
}

export function Stat({ title, value, sub }: { title: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat-card glass-panel">
      <div className="stat-content">
        <p className="stat-title">{title}</p>
        <div className="stat-value-row"><h3 className="stat-value">{value}</h3></div>
        {sub ? <p className="text-muted" style={{ margin: 0, fontSize: '0.85rem' }}>{sub}</p> : null}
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
        <p key={m.id} style={{ margin: '4px 0' }}>
          <span className="text-muted">{when(m.createdAt)} · {m.isSystem ? 'Fixli' : name(m.senderId)}:</span> {m.text}{m.imageUrl ? <a href={m.imageUrl} target="_blank" rel="noreferrer"> [photo]</a> : null}{m.isFlagged ? <strong style={{ color: 'var(--warning)' }}> (contact info)</strong> : null}
        </p>
      ))}
    </Section>
  );
}
