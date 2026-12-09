import { listDueRecurring } from '../api';
import { useLoad } from '../hooks';
import { Failed, Loading, PageHeader, when } from '../ui';
import './Pages.css';

/** Read-only: what the recurring-jobs runner should create now. A long list means it is not running. */
export default function Recurring() {
  const { data, loading, error, errorStatus, reload } = useLoad(listDueRecurring);
  const featureOff = errorStatus === 404;
  return (
    <div className="page-container">
      <PageHeader
        title="Recurring jobs due"
        subtitle="Schedules the runner should create now. An empty list is healthy when nothing is due."
        actions={<button className="btn btn-ghost" onClick={reload}>Refresh</button>}
      />
      {loading && !data ? <Loading /> : featureOff ? (
        <div className="state-box">
          <p>Recurring jobs are switched off on this API (<code>ENABLED_FEATURES</code> must include <code>recurring_jobs</code>).</p>
        </div>
      ) : error && !data ? (
        <Failed message={error} retry={reload} />
      ) : (
        <div className="card glass-panel table-card">
          <table className="data-table">
            <thead><tr><th>Service</th><th>Due since</th><th>How often</th><th>Customer id</th></tr></thead>
            <tbody>
              {!data?.length ? (
                <tr><td colSpan={4} className="empty-cell">Nothing is due.</td></tr>
              ) : data.map((r) => (
                <tr key={r.id}>
                  <td>{r.service?.name ?? '–'}</td>
                  <td>{when(r.nextExecutionDate)}</td>
                  <td>{r.frequency?.toLowerCase() ?? '–'}</td>
                  <td className="mono"><code>{r.property.userId}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
