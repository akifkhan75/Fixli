import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AiDraftButton } from './AiDraft';
import { summariseDispute, getDisputeDetail, getDisputeTranscript, listDisputes, money, parseMajor, resolveDispute } from '../api';
import { useLoad, usePaged } from '../hooks';
import { useStaff } from '../staff';
import { Badge, ChatSection, errText, Failed, Loading, LoadMore, Section, when } from '../ui';
import './Pages.css';

function Dispute({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { can, me } = useStaff();
  const { data: d, loading, error, reload } = useLoad(() => getDisputeDetail(id), [id]);
  const [resolution, setResolution] = useState('');
  const [outcome, setOutcome] = useState<'' | 'CONFIRM' | 'VOID'>('');
  const [stageOutcome, setStageOutcome] = useState<'' | 'RELEASE' | 'REFUND' | 'RESUME'>('');
  const [adjust, setAdjust] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | undefined>();
  if (loading && !d) return <Loading />;
  if (error && !d) return <Failed message={error} retry={reload} />;
  if (!d) return null;
  const closed = d.status === 'RESOLVED' || d.status === 'CLOSED';
  const appealed = d.status === 'APPEALED';
  const firstDecider = appealed && d.firstResolvedById === me?.id;
  const act = async (status: 'IN_REVIEW' | 'RESOLVED' | 'CLOSED') => {
    setErr(undefined);
    const body: Parameters<typeof resolveDispute>[1] = { status, ...(resolution.trim() ? { resolution: resolution.trim() } : {}) };
    if (status !== 'IN_REVIEW') {
      if (!resolution.trim()) return setErr('Write what was decided; both sides see it.');
      if (outcome) body.paymentOutcome = outcome;
      if (!appealed && d.project?.stage?.status === 'DISPUTED') {
        if (!stageOutcome) return setErr('Choose what happens to the stage and its money.');
        body.stageOutcome = stageOutcome;
      }
      if (adjust.trim()) {
        const amount = parseMajor(adjust);
        if (amount == null || amount === 0) return setErr('The ledger change must be a number (minus to reduce what the worker owes).');
        body.ledgerAdjustment = { amount, note: `Dispute ${d.id.slice(-6)}: ${resolution.trim()}`.slice(0, 300) };
      }
    }
    setBusy(true);
    try { await resolveDispute(d.id, body); await reload(); onChanged(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div>
      <div className="page-header">
        <h2 style={{ margin: 0 }}>{d.reason}</h2>
        <div className="row-actions"><Badge value={d.category} /><Badge value={d.status} /></div>
      </div>
      <div className="detail-grid">
        <div><p className="text-muted">Raised by</p><p>{d.raisedBy.name} ({d.raisedBy.type})</p></div>
        {d.project ? (
          <>
            <div><p className="text-muted">Project</p><p>{d.project.title} · {d.project.status.toLowerCase().replace(/_/g, ' ')}</p></div>
            <div><p className="text-muted">Stage</p><p>{d.project.stage ? <>{d.project.stage.title} · {money(d.project.stage.amount, d.project.currency)} <Badge value={d.project.stage.status} /></> : '–'}</p></div>
            <div><p className="text-muted">Paid by</p><p>{d.project.paymentMode === 'ESCROW' ? 'Card, held by Trova' : 'Directly to the professional'}</p></div>
            {d.project.stage?.submittedNote ? <div><p className="text-muted">Professional's note</p><p>{d.project.stage.submittedNote}</p></div> : null}
          </>
        ) : (
          <>
            <div><p className="text-muted">Job</p><p>{d.jobRequest.title ?? 'Job'} · {d.jobRequest.status.toLowerCase()}</p></div>
            <div><p className="text-muted">Agreed price</p><p>{d.jobRequest.agreedAmount != null ? money(d.jobRequest.agreedAmount, d.jobRequest.agreedCurrency) : '–'}</p></div>
            <div><p className="text-muted">Payment</p><p>{d.payment ? <>{money(d.payment.amount, d.payment.currency)} <Badge value={d.payment.status} />{d.payment.claimedAmount != null ? <> · customer says they paid {money(d.payment.claimedAmount, d.payment.currency)}</> : null}</> : '–'}</p></div>
          </>
        )}
        <div><p className="text-muted">Opened</p><p>{when(d.createdAt)}</p></div>
      </div>
      {can('disputes.resolve') ? <AiDraftButton label="Summarise with AI" make={() => summariseDispute(d.id)} /> : null}
      {d.description ? <p style={{ whiteSpace: 'pre-wrap' }}>{d.description}</p> : null}
      {d.evidence?.length ? (
        <div className="detail-grid" style={{ marginTop: 12 }}>
          {d.evidence.map((u: string, k: number) => <a key={k} href={u} target="_blank" rel="noreferrer"><img className="doc-img" src={u} alt={`Evidence ${k + 1}`} /></a>)}
        </div>
      ) : null}
      {!d.project && d.jobRequest && can('jobs.read') ? <p><Link to={`/jobs?open=${d.jobRequest.id}`}>Open the job</Link></p> : null}
      <Section title="Timeline">
        {d.timeline?.length ? (
          <table className="data-table"><tbody>{d.timeline.map((e: { id: string; at: string; what: string; detail: string | null }) => (
            <tr key={e.id}><td style={{ whiteSpace: 'nowrap' }}>{when(e.at)}</td><td>{e.what.replace(/_/g, ' ').toLowerCase()}</td><td className="text-muted">{e.detail ?? ''}</td></tr>
          ))}</tbody></table>
        ) : <p className="text-muted">Nothing recorded yet.</p>}
      </Section>
      {d.conversationId && can('chat.read') ? <ChatSection load={() => getDisputeTranscript(d.id)} /> : null}
      {d.appealedAt ? <Section title="Appeal"><p style={{ whiteSpace: 'pre-wrap' }}>{d.appealReason}</p><p className="text-muted">{when(d.appealedAt)}{appealed ? ' · the first decision is below; the money it moved stays unless you correct it' : ''}</p></Section> : null}
      {appealed && d.resolution ? <p><strong>First decision:</strong> {d.resolution}</p> : null}
      {firstDecider ? <p className="form-error">You made the first decision, so a colleague has to decide this appeal.</p> : null}
      {closed ? <p><strong>Decision:</strong> {d.resolution ?? 'Closed'}</p> : can('disputes.resolve') && !firstDecider ? (
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <textarea className="reason-input" rows={3} placeholder="What was decided (both sides see this)" value={resolution} onChange={(e) => setResolution(e.target.value)} />
          {!appealed && d.payment && d.payment.status !== 'CONFIRMED' ? (
            <label className="text-muted">Cash payment&nbsp;
              <select value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}>
                <option value="">Leave as is</option><option value="CONFIRM">It was paid (book commission)</option><option value="VOID">It was not paid (void it)</option>
              </select>
            </label>
          ) : null}
          {!appealed && d.project?.stage?.status === 'DISPUTED' ? (can('finance.adjust') ? (
            <label className="text-muted">Disputed stage&nbsp;
              <select value={stageOutcome} onChange={(e) => setStageOutcome(e.target.value as typeof stageOutcome)}>
                <option value="">Choose…</option>
                <option value="RELEASE">{d.project.paymentMode === 'ESCROW' ? 'Pay the professional (release held money)' : 'It was done and paid (book commission)'}</option>
                <option value="REFUND">{d.project.paymentMode === 'ESCROW' ? 'Refund the customer and cancel the stage' : 'Cancel the stage'}</option>
                <option value="RESUME">Send the stage back to work</option>
              </select>
            </label>
          ) : <p className="text-muted">Closing this needs someone with finance access: it decides where the money goes.</p>) : null}
          {can('finance.adjust') && (!d.project || appealed) ? <input className="reason-input" placeholder="Part refund or charge: change what the worker owes, e.g. -200 (optional)" value={adjust} onChange={(e) => setAdjust(e.target.value)} /> : null}
          <div className="row-actions">
            {d.status === 'OPEN' ? <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => act('IN_REVIEW')}>Start review</button> : null}
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => act('RESOLVED')}>Resolve</button>
            <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => act('CLOSED')}>Close without action</button>
          </div>
        </div>
      ) : null}
      {err ? <p className="form-error" role="alert">{err}</p> : null}
    </div>
  );
}

export default function Disputes() {
  const { clearBadge, resync } = useStaff();
  const [status, setStatus] = useState('OPEN_ALL');
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const list = usePaged((cursor) => listDisputes({ status: status || undefined, category: category || undefined, kind: kind || undefined, cursor }), [status, category, kind, resync]);
  const { data, loading, error, reload, items } = list;
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { clearBadge('dispute'); }, [clearBadge]);
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Disputes</h1>
        <div className="row-actions">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="OPEN_ALL">To decide</option><option value="APPEALED">Appeals</option><option value="OPEN">open</option><option value="IN_REVIEW">in review</option><option value="RESOLVED">resolved</option><option value="CLOSED">closed</option><option value="">All</option>
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category"><option value="">Any category</option>{['PAYMENT', 'QUALITY', 'DAMAGE', 'NO_SHOW', 'PRICE', 'BEHAVIOUR', 'OTHER'].map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ').toLowerCase()}</option>)}</select>
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind"><option value="">Jobs and projects</option><option value="job">Jobs</option><option value="project">Projects</option></select>
          <button className="btn btn-ghost" onClick={reload}>Refresh</button>
        </div>
      </div>
      {open ? <Section title="Dispute" actions={<button className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button>}><Dispute key={open} id={open} onChanged={reload} /></Section> : null}
      {loading && !data ? <Loading /> : error && !data ? <Failed message={error} retry={reload} /> : (
        <div className="card glass-panel">
          <table className="data-table">
            <thead><tr><th>Raised by</th><th>Reason</th><th>Status</th><th>Opened</th></tr></thead>
            <tbody>
              {!items.length ? <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32 }}>No disputes.</td></tr> : items.map((d) => (
                <tr key={d.id} className="clickable" onClick={() => setOpen(d.id)}>
                  <td>{d.raisedBy.name} <span className="text-muted">({d.raisedBy.type})</span></td>
                  <td>{d.reason}</td><td><Badge value={d.status} /></td><td>{when(d.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <LoadMore list={list} />
        </div>
      )}
    </div>
  );
}
