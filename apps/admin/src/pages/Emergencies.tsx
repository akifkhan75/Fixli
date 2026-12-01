import { useState } from 'react';
import { listEmergencyClasses, resetEmergencyClass, saveEmergencyClass, type EmergencyClass } from '../api';
import { useDialog } from '../dialog';
import { useLoad } from '../hooks';
import { useStaff } from '../staff';
import { errText, Failed, Loading, Section } from '../ui';

const LABEL: Record<string, string> = { WATER: 'Water leak', ELECTRIC: 'Electrical hazard', GAS: 'Gas smell' };

function Row({ rule, onSaved }: { rule: EmergencyClass; onSaved: () => void }) {
  const { can } = useStaff();
  const dialog = useDialog();
  const [names, setNames] = useState((rule.categoryNames ?? [rule.builtIn]).join(', '));
  const [seconds, setSeconds] = useState(rule.acceptSeconds ? String(rule.acceptSeconds) : '');
  const [msg, setMsg] = useState<string | undefined>();
  const save = async () => {
    const list = names.split(',').map((x) => x.trim()).filter(Boolean);
    if (!list.length) return setMsg('Name at least one service.');
    if (seconds && !(Number.isInteger(Number(seconds)) && Number(seconds) >= 30 && Number(seconds) <= 900)) return setMsg('30 to 900 seconds.');
    if (!(await dialog.confirm({ title: `Change where "${LABEL[rule.kind]}" emergencies go?`, confirmLabel: 'Save', danger: true }))) return;
    try { await saveEmergencyClass(rule.kind, { categoryNames: list, ...(seconds ? { acceptSeconds: Number(seconds) } : {}) }); setMsg('Saved'); onSaved(); } catch (e) { setMsg(errText(e)); }
  };
  return (
    <tr>
      <td>{LABEL[rule.kind] ?? rule.kind}<div className="text-muted">{rule.categoryNames ? 'set by staff' : 'built-in rule'}</div></td>
      <td><input className="reason-input" aria-label={`Services for ${rule.kind}`} disabled={!can('config.edit')} value={names} onChange={(e) => setNames(e.target.value)} /></td>
      <td><input className="reason-input" style={{ width: 110 }} inputMode="numeric" placeholder="default" aria-label={`Seconds to accept ${rule.kind}`} disabled={!can('config.edit')} value={seconds} onChange={(e) => setSeconds(e.target.value)} /></td>
      <td>{can('config.edit') ? <div className="row-actions"><button className="btn btn-sm btn-primary" onClick={save}>Save</button>{rule.categoryNames ? <button className="btn btn-sm btn-ghost" onClick={async () => { try { await resetEmergencyClass(rule.kind); onSaved(); } catch (e) { setMsg(errText(e)); } }}>Use built-in</button> : null}</div> : null}{msg ? <span className="text-muted">{msg}</span> : null}</td>
    </tr>
  );
}

export function Emergencies() {
  const { data, loading, error, reload } = useLoad(listEmergencyClasses);
  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;
  return (
    <Section title="Emergencies (SOS)">
      <p className="text-muted">Which service an SOS goes to (first one that exists, by catalogue name) and how long the nearest professional has to accept.</p>
      <table className="data-table">
        <thead><tr><th>Emergency</th><th>Services, in order</th><th>Seconds to accept</th><th /></tr></thead>
        <tbody>{(data ?? []).map((r) => <Row key={`${r.kind}:${r.categoryNames?.join()}:${r.acceptSeconds}`} rule={r} onSaved={reload} />)}</tbody>
      </table>
    </Section>
  );
}
