import { useState } from 'react';
import { previewFlag, saveFlagRules, type Flag, type FlagRule } from '../api';
import { errText } from '../ui';

/** What staff type: lists are comma separated. */
interface Draft { countries: string; cities: string; categories: string; userType: string; userIds: string; after: string; before: string; percent: string; value: boolean }
const blank: Draft = { countries: '', cities: '', categories: '', userType: '', userIds: '', after: '', before: '', percent: '', value: true };
const join = (x?: string[]) => (x ?? []).join(', ');
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
// A cohort date means the start of that day, here.
const toDay = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-CA') : '');
const fromDay = (d: string) => new Date(`${d}T00:00:00`).toISOString();

const toDraft = (r: FlagRule): Draft => ({
  countries: join(r.when.countries), cities: join(r.when.cities), categories: join(r.when.categories), userType: r.when.userTypes?.[0] ?? '', userIds: join(r.when.userIds),
  after: toDay(r.when.signedUpAfter), before: toDay(r.when.signedUpBefore), percent: r.percent === undefined ? '' : String(r.percent), value: r.value,
});

const toRule = (d: Draft): FlagRule => ({
  when: {
    ...(d.countries.trim() ? { countries: split(d.countries).map((c) => c.toUpperCase()) } : {}),
    ...(d.cities.trim() ? { cities: split(d.cities) } : {}),
    ...(d.categories.trim() ? { categories: split(d.categories) } : {}),
    ...(d.userType ? { userTypes: [d.userType] } : {}),
    ...(d.userIds.trim() ? { userIds: split(d.userIds) } : {}),
    ...(d.after ? { signedUpAfter: fromDay(d.after) } : {}),
    ...(d.before ? { signedUpBefore: fromDay(d.before) } : {}),
  },
  ...(d.percent.trim() ? { percent: Number(d.percent) } : {}),
  value: d.value,
});

export function FlagRules({ flag, editable, onSaved }: { flag: Flag; editable: boolean; onSaved: () => void }) {
  const [rules, setRules] = useState<Draft[]>(() => flag.rules.map(toDraft));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState({ userId: '', city: '', category: '' });
  const [answer, setAnswer] = useState<string | undefined>();
  const change = (i: number, patch: Partial<Draft>) => setRules((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) => setRules((all) => { const next = [...all]; const [r] = next.splice(i, 1); next.splice(i + by, 0, r); return next; });

  const save = async () => {
    const bad = rules.findIndex((r) => r.percent.trim() && !(Number.isInteger(Number(r.percent)) && Number(r.percent) >= 1 && Number(r.percent) <= 100));
    if (bad >= 0) return setMsg({ ok: false, text: `Rule ${bad + 1}: the percentage is a whole number from 1 to 100.` });
    setBusy(true); setMsg(null);
    try { await saveFlagRules(flag.key, rules.map(toRule), flag.version); setMsg({ ok: true, text: 'Saved. It takes effect within a minute.' }); onSaved(); }
    catch (e) { setMsg({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  };
  const check = async () => {
    if (!who.userId.trim()) return setAnswer('Enter a user id (Users page).');
    try {
      const r = await previewFlag(flag.key, { userId: who.userId.trim(), city: who.city.trim() || undefined, category: who.category.trim() || undefined });
      setAnswer(`${r.value ? 'On' : 'Off'}, ${r.matchedRule === null ? 'by the default (no rule matches)' : `by rule ${r.matchedRule + 1}`}`);
    } catch (e) { setAnswer(errText(e)); }
  };
  const field = (i: number, k: keyof Omit<Draft, 'value'>, label: string, type = 'text') => (
    <label className="text-muted" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{label}
      <input className="reason-input" type={type} disabled={!editable} value={rules[i][k]} onChange={(e) => change(i, { [k]: e.target.value })} />
    </label>
  );

  return (
    <div style={{ padding: '8px 0' }}>
      <p className="text-muted">Rules are tried from the top; the first that matches wins. Everyone else gets the default ({flag.value ? 'on' : 'off'}). Every filled-in field must match; separate several values with commas.</p>
      {!rules.length ? <p className="text-muted">No rules: the default applies to everyone.</p> : null}
      {rules.map((r, i) => (
        <fieldset key={i} className="rule">
          <legend>Rule {i + 1}</legend>
          <div className="detail-grid">
            {field(i, 'countries', 'Countries (PK, AE)')}{field(i, 'cities', 'Cities')}{field(i, 'categories', 'Services (PLUMBING)')}
            <label className="text-muted" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Who
              <select disabled={!editable} value={r.userType} onChange={(e) => change(i, { userType: e.target.value })}><option value="">Anyone</option><option value="customer">Customers</option><option value="worker">Professionals</option></select>
            </label>
            {field(i, 'userIds', 'Only these user ids')}{field(i, 'after', 'Signed up on or after', 'date')}{field(i, 'before', 'Signed up before', 'date')}{field(i, 'percent', '% of matching users (all if empty)')}
            <label className="text-muted" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Then it is
              <select disabled={!editable} value={r.value ? 'on' : 'off'} onChange={(e) => change(i, { value: e.target.value === 'on' })}><option value="on">On</option><option value="off">Off</option></select>
            </label>
          </div>
          {editable ? (
            <div className="row-actions" style={{ marginTop: 8 }}>
              <button className="btn btn-sm btn-ghost" disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
              <button className="btn btn-sm btn-ghost" disabled={i === rules.length - 1} onClick={() => move(i, 1)}>Move down</button>
              <button className="btn btn-sm btn-ghost" onClick={() => setRules((all) => all.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ) : null}
        </fieldset>
      ))}
      {editable ? <div className="row-actions">
        <button className="btn btn-sm btn-ghost" onClick={() => setRules((all) => [...all, { ...blank }])}>Add a rule</button>
        <button className="btn btn-sm btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save rules'}</button>
      </div> : null}
      {msg ? <p className={msg.ok ? 'text-muted' : 'form-error'} role="status">{msg.text}</p> : null}
      <p className="text-muted" style={{ marginTop: 12 }}>Test the saved rules for one person</p>
      <div className="row-actions">
        <input className="reason-input" placeholder="User id" aria-label="User id to test" value={who.userId} onChange={(e) => setWho({ ...who, userId: e.target.value })} />
        <input className="reason-input" placeholder="City (optional)" aria-label="City to test" value={who.city} onChange={(e) => setWho({ ...who, city: e.target.value })} />
        <input className="reason-input" placeholder="Service (optional)" aria-label="Service to test" value={who.category} onChange={(e) => setWho({ ...who, category: e.target.value })} />
        <button className="btn btn-sm btn-ghost" onClick={check}>Test</button>
        {answer ? <strong role="status">{answer}</strong> : null}
      </div>
    </div>
  );
}
