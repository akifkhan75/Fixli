import { useState } from 'react';
import { getProject, getProjectTranscript, listProjects, money, projectAction, type ProjectRow } from '../api';
import { RevealPhone } from '../contact';
import { useLoad, usePaged } from '../hooks';
import { useStaff } from '../staff';
import { Badge, ChatSection, Failed, Loading, LoadMore, ReasonButton, Section, when } from '../ui';
import './Pages.css';

const label = (v: string) => v.replace(/_/g, ' ').toLowerCase();
const STATUSES = ['DRAFT', 'OPEN', 'AWARDED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

function Project({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { can } = useStaff();
  const { data: p, loading, error, reload } = useLoad(() => getProject(id), [id]);
  if (loading && !p) return <Loading />;
  if (error && !p) return <Failed message={error} retry={reload} />;
  if (!p) return null;
  const act = (action: 'cancel' | 'hide' | 'unhide') => async (reason: string) => { await projectAction(p.id, action, reason); await reload(); onChanged(); };
  const live = !['COMPLETED', 'CANCELLED'].includes(p.status);
  return (
    <div>
      <div className="page-header">
        <div><h2 style={{ margin: 0 }}>{p.title}</h2><p className="text-muted mono" style={{ margin: 0 }}>{p.id}</p></div>
        <div className="row-actions">
          <Badge value={p.status} />{p.hiddenAt ? <Badge value="HIDDEN" /> : null}
          {can('projects.manage') && !p.hiddenAt && ['DRAFT', 'OPEN'].includes(p.status) ? <ReasonButton label="Hide" ask="Why? Professionals stop seeing it; the customer is told this reason." onConfirm={act('hide')} /> : null}
          {can('projects.manage') && p.hiddenAt ? <ReasonButton label="Show again" ask="Why is it being shown again?" onConfirm={act('unhide')} /> : null}
          {can('projects.manage') && live ? <ReasonButton danger label="Cancel project" ask="Why is staff cancelling this project? Both sides are told; held money for stages not started is refunded." onConfirm={act('cancel')} /> : null}
        </div>
      </div>
      {p.hiddenReason ? <p className="form-error">Hidden: {p.hiddenReason}</p> : null}
      {p.cancelReason ? <p className="text-muted">Cancelled: {p.cancelReason}</p> : null}
      <div className="detail-grid">
        <div><p className="text-muted">Customer</p><p>{p.customer.name}</p><RevealPhone userId={p.customer.id} /></div>
        <div><p className="text-muted">Professional</p><p>{p.awardedWorker?.user.name ?? 'Not hired yet'}</p>{p.awardedWorker ? <RevealPhone userId={p.awardedWorker.id} /> : null}</div>
        <div><p className="text-muted">Work</p><p>{p.category.name} · {label(p.workType)} · {label(p.propertyType)}</p></div>
        <div><p className="text-muted">Area</p><p>{[p.area, p.city].filter(Boolean).join(', ') || '–'}</p></div>
        <div><p className="text-muted">Price</p><p>{p.agreedAmount != null ? money(p.agreedAmount, p.currency) : p.budgetMin != null || p.budgetMax != null ? `Budget ${money(p.budgetMin ?? 0, p.currency)} – ${money(p.budgetMax ?? 0, p.currency)}` : '–'}</p></div>
        <div><p className="text-muted">Paid by</p><p>{p.paymentMode === 'ESCROW' ? 'Card, held by Fixli' : 'Directly to the professional'}</p></div>
      </div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{p.description}</p>
      {p.photos.length ? <div className="detail-grid">{p.photos.map((u, k) => <a key={u} href={u} target="_blank" rel="noreferrer"><img className="doc-img" src={u} alt={`Photo ${k + 1}`} /></a>)}</div> : null}
      {p.milestones.length ? (
        <Section title="Stages"><table className="data-table"><thead><tr><th>Stage</th><th>Amount</th><th>Status</th><th>Payments</th></tr></thead><tbody>{p.milestones.map((m) => (
          <tr key={m.id}><td>{m.title}{m.submittedNote ? <div className="text-muted">{m.submittedNote}</div> : null}</td><td>{money(m.amount, p.currency)}</td><td><Badge value={m.status} /></td>
            <td>{m.payments.map((x) => <div key={x.id}>{x.method.toLowerCase()} {money(x.amount, p.currency)} <Badge value={x.status} /></div>)}</td></tr>
        ))}</tbody></table></Section>
      ) : null}
      <Section title={`Prices received (${p.bids.length})`}>
        {!p.bids.length ? <p className="text-muted">None.</p> : <table className="data-table"><tbody>{p.bids.map((b) => <tr key={b.id}><td>{b.worker.user.name}</td><td>{money(b.totalAmount, p.currency)}</td><td>{b.durationDays} days</td><td><Badge value={b.status} /></td><td className="text-muted">{b.note ?? ''}</td></tr>)}</tbody></table>}
      </Section>
      {p.disputes.length ? <Section title="Disputes">{p.disputes.map((d) => <p key={d.id}>{d.reason} <Badge value={d.status} /> <span className="text-muted">{when(d.createdAt)}</span></p>)}</Section> : null}
      {p.awardedWorker && can('chat.read') ? <ChatSection load={() => getProjectTranscript(p.id)} /> : null}
    </div>
  );
}

export default function Projects() {
  const [status, setStatus] = useState('');
  const [hidden, setHidden] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = usePaged((cursor) => listProjects({ status: status || undefined, hidden: hidden ? 'true' : undefined, q: q || undefined, cursor }), [status, hidden, q]);
  const { data, loading, error, reload, items } = list;
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Projects</h1>
        <div className="row-actions">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          <label className="text-muted"><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> hidden only</label>
          <button className="btn btn-ghost" onClick={reload}>Refresh</button>
        </div>
      </div>
      <form className="row-actions" onSubmit={(e) => { e.preventDefault(); setQ(text.trim()); }}>
        <input className="reason-input" style={{ flex: 1, minWidth: 220 }} placeholder="Project id, title or customer name" aria-label="Search projects" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary">Search</button>
      </form>
      {open ? <Section title="Project" actions={<button className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button>}><Project key={open} id={open} onChanged={reload} /></Section> : null}
      {loading && !data ? <Loading /> : error && !data ? <Failed message={error} retry={reload} /> : (
        <div className="card glass-panel">
          <table className="data-table">
            <thead><tr><th>Project</th><th>Status</th><th>Customer → professional</th><th>Prices</th><th>Created</th></tr></thead>
            <tbody>
              {!items.length ? <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32 }}>No projects.</td></tr> : items.map((p: ProjectRow) => (
                <tr key={p.id} className="clickable" onClick={() => setOpen(p.id)}>
                  <td><button className="link-button" onClick={() => setOpen(p.id)}>{p.title}</button><div className="text-muted">{p.category.name}{p.city ? ` · ${p.city}` : ''}</div></td>
                  <td><Badge value={p.status} />{p.hiddenAt ? <Badge value="HIDDEN" /> : null}{p._count.disputes ? <div className="text-muted">{p._count.disputes} dispute(s)</div> : null}</td>
                  <td>{p.customer.name} → {p.awardedWorker?.user.name ?? '–'}</td>
                  <td>{p._count.bids}</td><td>{when(p.createdAt)}</td>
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
