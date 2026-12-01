import { useEffect, useState } from 'react';
import { useStaff } from '../staff';
import { ApiError, decideCase, getCase, listCases, revealReference, type CaseDetail } from '../api';
import { usePaged } from '../hooks';
import { LoadMore } from '../ui';
import './Pages.css';

const TYPE_LABEL: Record<string, string> = { ID: 'ID card', SELFIE: 'Selfie', TRADE_LICENSE: 'Trade licence', INSURANCE: 'Insurance' };
const NEEDS_EXPIRY = ['TRADE_LICENSE', 'INSURANCE'];
const VIEWS = { SUBMITTED: 'Waiting', EXPIRING: 'Expiring soon', EXPIRED: 'Expired', APPROVED: 'Approved', NEEDS_INFO: 'Asked again', REJECTED: 'Rejected' } as const;
type View = keyof typeof VIEWS;

const REVEAL_MS = 60_000;

/** The full ID number, on request only: recorded in the audit log and hidden again after a minute. */
function IdNumber({ caseId, masked }: { caseId: string; masked: string }) {
  const { can } = useStaff();
  const [full, setFull] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  useEffect(() => {
    if (!full) return undefined;
    const t = setTimeout(() => setFull(null), REVEAL_MS);
    return () => clearTimeout(t);
  }, [full]);
  return (
    <p>
      ID number <code>{full ?? masked}</code>{' '}
      {can('verification.reveal') ? (
        <button className="btn btn-sm btn-ghost" onClick={async () => {
          if (full) { setFull(null); return; }
          setError(undefined);
          try { setFull((await revealReference(caseId)).reference); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach the server.'); }
        }}>{full ? 'Hide' : 'Reveal ID number (recorded in the audit log)'}</button>
      ) : null}
      {error ? <span className="form-error" role="alert"> {error}</span> : null}
    </p>
  );
}

export default function Verifications() {
  const { clearBadge, resync, can } = useStaff();
  const [view, setView] = useState<View>('SUBMITTED');
  const [type, setType] = useState('');
  const queue = usePaged((cursor) => listCases({ ...(view === 'EXPIRING' ? { expiring: 'true' as const } : { status: view }), type: type || undefined, cursor }), [view, type, resync]);
  const [expiresAt, setExpiresAt] = useState('');
  const canOpen = can('documents.view');
  useEffect(() => { clearBadge('verification'); }, [clearBadge]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [detailError, setDetailError] = useState<string | undefined>();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const open = async (id: string) => {
    if (!canOpen) return;
    setOpenId(id); setDetail(null); setDetailError(undefined); setReason(''); setExpiresAt('');
    try { setDetail(await getCase(id)); } catch (e) { setDetailError(e instanceof ApiError ? e.message : 'Could not load the documents.'); }
  };

  const decide = async (decision: 'APPROVE' | 'REJECT' | 'NEEDS_INFO') => {
    if (!detail) return;
    if (decision !== 'APPROVE' && !reason.trim()) { setDetailError('Please write what the worker should fix.'); return; }
    if (decision === 'APPROVE' && NEEDS_EXPIRY.includes(detail.type) && !expiresAt) { setDetailError('Enter the date this document runs out.'); return; }
    setBusy(true); setDetailError(undefined);
    try {
      // The end of the chosen day, so "today" is not already past.
      const until = decision === 'APPROVE' && expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : undefined;
      await decideCase(detail.id, decision, reason.trim() || undefined, until);
      setOpenId(null); setDetail(null);
      await queue.reload();
    } catch (e) { setDetailError(e instanceof ApiError ? e.message : 'Could not save your decision.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Worker verifications</h1>
        <div className="row-actions">
          <select value={view} onChange={(e) => { setView(e.target.value as View); setOpenId(null); setDetail(null); }} aria-label="Which documents">{Object.entries(VIEWS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Document type"><option value="">All documents</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
      </div>
      {canOpen ? null : <p className="text-muted">You can see the queue. Opening documents and deciding needs the Verification role.</p>}

      {openId ? (
        <div className="card glass-panel" style={{ padding: '1.5rem' }}>
          <div className="page-header">
            <h2>{detail ? `${detail.worker.user.name} · ${TYPE_LABEL[detail.type] ?? detail.type}` : 'Loading…'}</h2>
            <button className="btn btn-ghost" onClick={() => { setOpenId(null); setDetail(null); }}>Back to list</button>
          </div>
          {detail ? (
            <>
              <p className="text-muted">
                Phone {detail.worker.user.phone ?? '—'} · submitted {new Date(detail.createdAt).toLocaleString()}
              </p>
              {detail.referenceMasked ? <IdNumber key={detail.id} caseId={detail.id} masked={detail.referenceMasked} /> : null}
              <p className="text-muted">Other documents: {detail.worker.verifications.map((v) => `${TYPE_LABEL[v.type] ?? v.type} (${v.status.toLowerCase().replace('_', ' ')})`).join(', ')}</p>
              <div className="detail-grid" style={{ margin: '1rem 0' }}>
                {detail.documents.map((d, i) => <img key={d.url} className="doc-img" src={d.url} alt={`Document ${i + 1}`} />)}
              </div>
              {detail.status === 'SUBMITTED' && can('verification.decide') ? <>
              <label className="text-muted" style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12, maxWidth: 260 }}>
                Runs out on{NEEDS_EXPIRY.includes(detail.type) ? ' (required)' : ' (optional)'}
                <input className="reason-input" type="date" min={new Date().toISOString().slice(0, 10)} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </label>
              <textarea className="reason-input" style={{ width: '100%' }} rows={3} placeholder="Reason (required to reject or ask for a new photo). The worker will read this." value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="row-actions" style={{ marginTop: '1rem' }}>
                <button className="btn btn-primary" disabled={busy} onClick={() => decide('APPROVE')}>Approve</button>
                <button className="btn btn-ghost" disabled={busy} onClick={() => decide('NEEDS_INFO')}>Ask for a new photo</button>
                <button className="btn btn-danger" disabled={busy} onClick={() => decide('REJECT')}>Reject</button>
              </div>
              </> : <p className="text-muted">Status: {detail.status.toLowerCase().replace('_', ' ')}</p>}
            </>
          ) : null}
          {detailError ? <p className="form-error" role="alert">{detailError}</p> : null}
        </div>
      ) : (
        <div className="card glass-panel list-card">
          <div className="table-header">
            <div className="col">Worker</div><div className="col">Phone</div><div className="col">Document</div><div className="col">Submitted</div><div className="col">Actions</div>
          </div>
          {queue.loading && !queue.data ? <div className="state-box">Loading…</div>
            : queue.error && !queue.data ? <div className="state-box"><p>{queue.error}</p><button className="btn btn-primary" onClick={queue.reload}>Try again</button></div>
            : !queue.items.length ? <div className="state-box">{view === 'SUBMITTED' ? 'Nothing waiting for review. 🎉' : 'Nothing here.'}</div>
            : queue.items.map((c) => (
              <div key={c.id} className={`table-row ${canOpen ? 'clickable' : ''}`} onClick={() => open(c.id)}>
                <div className="col font-medium">{c.worker.user.name}</div>
                <div className="col text-muted">{c.worker.user.phone ?? '—'}</div>
                <div className="col">{TYPE_LABEL[c.type] ?? c.type}</div>
                <div className="col text-muted">{new Date(c.createdAt).toLocaleString()}{c.expiresAt ? <div>runs out {new Date(c.expiresAt).toLocaleDateString()}</div> : null}</div>
                <div className="col">{canOpen ? <button className="btn btn-sm btn-primary">{c.status === 'SUBMITTED' ? 'Review' : 'View'}</button> : null}</div>
              </div>
            ))}
          <LoadMore list={queue} />
        </div>
      )}
    </div>
  );
}
