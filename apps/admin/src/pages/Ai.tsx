import { useState } from 'react';
import { explainAnomaly, getAiUsage, getAnomalies } from '../api';
import { useLoad } from '../hooks';
import { useStaff } from '../staff';
import { Failed, Loading, Section } from '../ui';
import { AiDraftButton } from './AiDraft';
import './Pages.css';

const GROUPS = { kind: 'What it was used for', model: 'Model', promptVersion: 'Prompt version' } as const;
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '–');
const usd = (micros: number | null) => (micros == null ? 'unknown' : `$${(micros / 1_000_000).toFixed(micros < 1_000_000 ? 4 : 2)}`);

function Anomalies() {
  const { can } = useStaff();
  const { data, loading, error, reload } = useLoad(getAnomalies);
  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;
  return (
    <Section title="Unusual this week">
      <p className="text-muted">The last 7 days against the 7 weeks before (plain statistics).</p>
      {!data?.items.length ? <p>Nothing unusual.</p> : data.items.map((a) => (
        <div key={a.metric}>
          <p><strong>{a.metric}: {a.latest}</strong> <span className="text-muted">usually about {a.usual}</span></p>
          {can('ai.read') ? <AiDraftButton label="Suggest reasons to check" make={() => explainAnomaly(a.metric)} /> : null}
        </div>
      ))}
    </Section>
  );
}

export default function Ai() {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toLocaleDateString('en-CA');
  const [from, setFrom] = useState(() => day(30));
  const [to, setTo] = useState(() => day(0));
  const [groupBy, setGroupBy] = useState<keyof typeof GROUPS>('kind');
  const { data, loading, error, reload } = useLoad(() => getAiUsage(new Date(`${from}T00:00:00`).toISOString(), new Date(`${to}T23:59:59`).toISOString(), groupBy), [from, to, groupBy]);
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">AI</h1>
        <div className="row-actions" style={{ alignItems: 'center' }}>
          <label className="text-muted">From <input className="reason-input" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
          <label className="text-muted">To <input className="reason-input" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as keyof typeof GROUPS)} aria-label="Group by">{Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
      </div>
      {loading && !data ? <Loading /> : error && !data ? <Failed message={error} retry={reload} /> : (
        <div className="card glass-panel" style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead><tr><th>{GROUPS[groupBy]}</th><th>Calls</th><th>Usable</th><th>Bad format</th><th>Errors</th><th>Typical / slow (ms)</th><th>Tokens in / out</th><th>Cost</th><th>Safety flags</th><th>Changed by customer</th></tr></thead>
            <tbody>{!data?.rows.length ? <tr><td colSpan={10} style={{ textAlign: 'center', padding: 32 }}>No AI calls in this period.</td></tr> : data.rows.map((r) => (
              <tr key={r.group}>
                <td>{r.group}</td><td>{r.calls}</td><td>{pct(r.valid, r.calls)}</td><td>{r.schemaFailures}</td><td>{r.errors}</td><td>{r.p50Ms} / {r.p95Ms}</td>
                <td>{r.inputTokens} / {r.outputTokens}</td>
                <td>{usd(r.costMicros)}{r.unpricedCalls ? <div className="text-muted">{r.unpricedCalls} call(s) not priced</div> : null}</td>
                <td>{r.safetyFlags}</td><td>{r.compared ? `${pct(r.overridden, r.compared)} of ${r.compared}` : '–'}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="text-muted">Cost needs a price per model (the AI_PRICES server setting); calls without one are not counted in it.</p>
        </div>
      )}
      <Anomalies />
    </div>
  );
}
