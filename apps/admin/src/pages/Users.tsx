import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getUserOverview, money, reactivateUser, searchUsers, suspendUser, type SearchUserRow } from '../api';
import { RevealPhone } from '../contact';
import { useDialog } from '../dialog';
import { useLoad, usePaged } from '../hooks';
import { useStaff } from '../staff';
import { Badge, errText, Failed, Loading, LoadMore, PageHeader, Section, when } from '../ui';
import './Pages.css';

const label = (v: string) => v.replace(/_/g, ' ').toLowerCase();

function Person({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { can } = useStaff();
  const dialog = useDialog();
  const { data: u, loading, error, reload } = useLoad(() => getUserOverview(id), [id]);
  const [busy, setBusy] = useState(false);
  if (loading && !u) return <Loading />;
  if (error && !u) return <Failed message={error} retry={reload} />;
  if (!u) return null;
  const suspended = u.status === 'SUSPENDED';
  const toggle = async () => {
    const reason = await dialog.reason({
      title: suspended ? `Turn ${u.name}'s account back on` : `Suspend ${u.name}`,
      label: suspended ? 'Why is this account being turned back on?' : 'Why? They are signed out everywhere.',
      confirmLabel: suspended ? 'Reactivate' : 'Suspend', danger: !suspended,
    });
    if (!reason) return;
    setBusy(true);
    try {
      if (suspended) await reactivateUser(u.id, reason);
      else {
        const r = await suspendUser(u.id, reason);
        const lines = ['Suspended and signed out.'];
        if (r.cancelled.length) lines.push(`${r.cancelled.length} open request(s) cancelled.`);
        if (r.offersWithdrawn) lines.push(`${r.offersWithdrawn} price offer(s) withdrawn.`);
        if (r.activeBookings.length) lines.push(`${r.activeBookings.length} live booking(s) were NOT cancelled; call both sides:`, ...r.activeBookings.map((j) => `• ${j.title ?? 'Job'} (${label(j.status)}) ${j.id}`));
        await dialog.notice({ title: 'Account suspended', body: lines.join('\n') });
      }
      await reload(); onChanged();
    } catch (e) { await dialog.notice({ title: 'Could not change the account', body: errText(e) }); } finally { setBusy(false); }
  };
  const w = u.worker;
  return (
    <div>
      <div className="page-header compact">
        <div>
          <h2 className="detail-title">{u.name}</h2>
          <p className="text-muted mono">{u.id}</p>
        </div>
        <div className="row-actions">
          <Badge value={u.status} />
          {can('users.suspend') && u.type !== 'admin' && u.status !== 'DELETED' ? (
            <button className={`btn btn-sm ${suspended ? 'btn-ghost' : 'btn-danger'}`} disabled={busy} onClick={toggle}>
              {busy ? '…' : suspended ? 'Reactivate' : 'Suspend'}
            </button>
          ) : null}
          {u.type === 'admin' ? <span className="text-muted">Staff lifecycle is managed under Staff & access</span> : null}
        </div>
      </div>
      <div className="detail-grid">
        <div><p className="text-muted">Type</p><p><Badge value={u.type} /></p></div>
        <div><p className="text-muted">Phone</p><p>{u.phone ?? '–'}</p>{u.phone ? <RevealPhone userId={u.id} /> : null}</div>
        <div><p className="text-muted">Email</p><p>{u.email ?? '–'}</p></div>
        <div><p className="text-muted">Joined</p><p>{when(u.createdAt)}</p></div>
        <div><p className="text-muted">Last sign-in</p><p>{when(u.lastLoginAt)}</p></div>
        {w ? <div><p className="text-muted">Professional</p><p>{label(w.activationStatus)}{w.isVerified ? ' · verified' : ''}{w.rating ? ` · ★ ${w.rating.toFixed(1)}` : ''} · {w.noShowCount} no-show(s)</p></div> : null}
        {w?.money ? <div><p className="text-muted">Money</p><p>{w.money.ledgerBalance < 0 ? `Trova owes ${money(-w.money.ledgerBalance, w.money.currency)}` : `Owes ${money(w.money.ledgerBalance, w.money.currency)}`}{w.money.balanceBlocked ? ' · paused' : ''}</p><Link to="/finance">Open Finance</Link></div> : null}
      </div>
      {w ? (
        <Section title="Documents">
          {!w.verifications.length ? <p className="text-muted">None sent.</p> : <ul className="drawer-list">{w.verifications.map((v) => <li key={v.id}>{label(v.type)} <Badge value={v.status} /> <span className="text-muted">sent {when(v.createdAt)}{v.expiresAt ? ` · runs out ${when(v.expiresAt)}` : ''}</span></li>)}</ul>}
        </Section>
      ) : null}
      <Section title={`Jobs (${u.jobCount})`}>
        {!u.jobs.length ? <p className="text-muted">None.</p> : <ul className="drawer-list">{u.jobs.map((j) => <li key={j.id}>{can('jobs.read') ? <Link to={`/jobs?open=${j.id}`}>{j.title ?? 'Job'}</Link> : j.title ?? 'Job'} <Badge value={j.status} /> <span className="text-muted">{when(j.createdAt)}</span></li>)}</ul>}
      </Section>
      <Section title="Disputes">
        {!u.disputes.length ? <p className="text-muted">None.</p> : <ul className="drawer-list">{u.disputes.map((d) => <li key={d.id}>{d.reason} <Badge value={d.status} /> <span className="text-muted">{when(d.createdAt)}</span></li>)}</ul>}
      </Section>
      <Section title="Safety">
        {!u.incidents.length ? <p className="text-muted">None.</p> : <ul className="drawer-list">{u.incidents.map((i) => <li key={i.id}>{label(i.kind ?? i.type)} · {i.reportedByThem ? 'reported by them' : 'about them'} <Badge value={i.severity} /> <Badge value={i.status} /> <span className="text-muted">{when(i.createdAt)}</span></li>)}</ul>}
      </Section>
      {u.history.length ? (
        <Section title="Suspension history">
          <ul className="drawer-list">{u.history.map((h) => <li key={h.id}><span className="text-muted">{when(h.createdAt)}:</span> {h.action === 'user.suspended' ? 'Suspended' : 'Reactivated'}{h.after?.reason ? `: ${h.after.reason}` : ''}</li>)}</ul>
        </Section>
      ) : null}
    </div>
  );
}

export default function Users() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [params, setParams] = useSearchParams();
  const open = params.get('open');
  const setOpen = (id: string | null) => setParams(id ? { open: id } : {}, { replace: true });
  const list = usePaged((cursor) => searchUsers({ q: q || undefined, type: type || undefined, status: status || undefined, cursor }), [q, type, status]);
  const { data, loading, error, reload, items } = list;

  return (
    <div className="page-container">
      <PageHeader
        title="Users"
        subtitle="Customers and professionals on the marketplace. Staff accounts are managed under Staff & access."
      />
      <form className="toolbar filters-bar" onSubmit={(e) => { e.preventDefault(); setQ(text.trim()); }}>
        <input className="reason-input" style={{ flex: 1, minWidth: 220 }} placeholder="Search by name, email, or phone..." aria-label="Search users" value={text} onChange={(e) => setText(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
          <option value="">Everyone</option>
          <option value="customer">Customers</option>
          <option value="worker">Professionals</option>
          <option value="admin">Staff</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Account status">
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="DELETED">Deleted</option>
        </select>
        <button className="btn btn-primary">Search</button>
      </form>
      {open ? (
        <Section title="Account" actions={<button className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button>}>
          <Person key={open} id={open} onChanged={reload} />
        </Section>
      ) : null}
      {loading && !data ? <Loading /> : error && !data ? <Failed message={error} retry={reload} /> : (
        <div className="card glass-panel table-card">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Contact</th><th>Type</th><th>Status</th><th>Joined</th></tr></thead>
            <tbody>
              {!items.length ? (
                <tr><td colSpan={5} className="empty-cell">No users found.</td></tr>
              ) : items.map((u: SearchUserRow) => (
                <tr key={u.id} className="clickable" onClick={() => setOpen(u.id)}>
                  <td><button className="link-button" onClick={() => setOpen(u.id)}>{u.name}</button></td>
                  <td><div>{u.email || '–'}</div><div className="text-muted">{u.phone || '–'}</div></td>
                  <td><Badge value={u.type} /></td>
                  <td><Badge value={u.status} />{u.worker ? <div className="text-muted">{label(u.worker.activationStatus)}</div> : null}</td>
                  <td>{when(u.createdAt)}</td>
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
