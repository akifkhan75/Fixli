import { listDueRecurring } from '../api';
import { useLoad } from '../hooks';
import { Failed, Loading, when } from '../ui';
import './Pages.css';

/** Read-only: what the recurring-jobs runner should create now. A long list means it is not running. */
export default function Recurring() {
  const { data, loading, error, reload } = useLoad(listDueRecurring);
  return (
    <div className="page-container">
      <div className="page-header"><h1 className="page-title">Recurring jobs due</h1><button className="btn btn-ghost" onClick={reload}>Refresh</button></div>
      {loading && !data ? <Loading /> : error && !data ? <Failed message={`${error} (the recurring-jobs feature may be switched off)`} retry={reload} /> : (
        <div className="card glass-panel">
          <table className="data-table">
            <thead><tr><th>Service</th><th>Due since</th><th>How often</th><th>Customer id</th></tr></thead>
            <tbody>{!data?.length ? <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32 }}>Nothing is due.</td></tr> : data.map((r) => (
              <tr key={r.id}><td>{r.service?.name ?? '–'}</td><td>{when(r.nextExecutionDate)}</td><td>{r.frequency?.toLowerCase() ?? '–'}</td><td className="mono"><code>{r.property.userId}</code></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
