import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dismissSignal, listSignals, runSignals, type Signal } from '../api';
import { useDialog } from '../dialog';
import { usePaged } from '../hooks';
import { useStaff } from '../staff';
import { Badge, errText, Failed, Loading, LoadMore, ReasonButton, when } from '../ui';
import './Pages.css';

const KIND: Record<string, (d: Record<string, unknown>) => string> = {
  SHARED_DEVICE: (d) => `Signed in on a phone shared by ${d.accounts} accounts`,
  SELF_DEALING: (d) => `Did ${d.jobs} job(s) for a customer who uses the same phone`,
  CANCELLATIONS: (d) => `Cancelled ${d.cancelled} of ${d.of} requests in ${d.days} days`,
  NO_SHOWS: (d) => `Did not arrive ${d.noShows} times`,
  CONTACT_SHARING: (d) => `${d.messages} chat messages with contact details in ${d.days} days`,
  CASH_DISPUTES: (d) => `${d.disputes} cash payment disputes as ${d.as} in ${d.days} days`,
};

export default function Signals() {
  const { can } = useStaff();
  const dialog = useDialog();
  const [status, setStatus] = useState('OPEN');
  const [busy, setBusy] = useState(false);
  const list = usePaged((cursor) => listSignals({ status, cursor }), [status]);
  const { data, loading, error, reload, items } = list;
  const run = async () => {
    setBusy(true);
    try { const r = await runSignals(); await reload(); await dialog.notice({ title: 'Search finished', body: `${r.found} finding(s). Ones already dismissed stay dismissed.` }); }
    catch (e) { await dialog.notice({ title: 'That did not work', body: errText(e) }); } finally { setBusy(false); }
  };
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Signals</h1>
        <div className="row-actions">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="OPEN">To look at</option><option value="DISMISSED">Dismissed</option></select>
          {can('safety.manage') ? <button className="btn btn-ghost" disabled={busy} onClick={run}>{busy ? 'Looking…' : 'Look now'}</button> : null}
        </div>
      </div>
      <p className="text-muted">Patterns found by fixed rules, several times a day. A signal is a reason to look, not proof; nothing happens to an account by itself.</p>
      {loading && !data ? <Loading /> : error && !data ? <Failed message={error} retry={reload} /> : (
        <div className="card glass-panel">
          <table className="data-table">
            <thead><tr><th>Who</th><th>What</th><th>First / last seen</th><th /></tr></thead>
            <tbody>{!items.length ? <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32 }}>Nothing here.</td></tr> : items.map((s: Signal) => (
              <tr key={s.id}>
                <td>{s.user?.name ?? s.userId}<div className="text-muted">{s.user?.type}</div>{s.user?.status && s.user.status !== 'ACTIVE' ? <Badge value={s.user.status} /> : null}{can('users.read') ? <div><Link to={`/users?open=${s.userId}`}>Open account</Link></div> : null}</td>
                <td>{KIND[s.kind]?.(s.detail) ?? s.kind}{s.dismissNote ? <div className="text-muted">Dismissed: {s.dismissNote}</div> : null}</td>
                <td>{when(s.firstSeenAt)}<div className="text-muted">{when(s.lastSeenAt)}</div></td>
                <td>{s.status === 'OPEN' && can('safety.manage') ? <ReasonButton label="Dismiss" ask="Why is this fine? It will not come back." onConfirm={async (r) => { await dismissSignal(s.id, r); await reload(); }} /> : null}</td>
              </tr>
            ))}</tbody>
          </table>
          <LoadMore list={list} />
        </div>
      )}
    </div>
  );
}
