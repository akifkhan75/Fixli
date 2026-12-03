import { useState } from 'react';
import { saveQuestion, setCategoryControls, type AdminCategory, type AdminQuestion } from '../api';
import { useDialog } from '../dialog';
import { useStaff } from '../staff';
import { errText } from '../ui';

const LANGS = [['en', 'English'], ['ur', 'Urdu'], ['ar', 'Arabic']] as const;
const CREDENTIALS = [['TRADE_LICENSE', 'Trade licence'], ['INSURANCE', 'Insurance'], ['ID', 'ID card'], ['SELFIE', 'Selfie']] as const;
const TYPES = { SINGLE: 'Choose one', MULTI: 'Choose several', YESNO: 'Yes or no', NUMBER: 'A number', TEXT: 'A few words' } as const;
type Words = Record<string, string>;
const clean = (w: Words) => Object.fromEntries(Object.entries(w).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));

/** Risk and required documents: they decide who is offered this work. */
export function Controls({ c, onSaved }: { c: AdminCategory; onSaved: () => void }) {
  const { can } = useStaff();
  const dialog = useDialog();
  const editable = can('config.edit');
  const [risk, setRisk] = useState(c.riskLevel);
  const [need, setNeed] = useState<string[]>(c.requiredCredentials);
  const [tips, setTips] = useState<Words>(c.safetyTips ?? {});
  const [msg, setMsg] = useState<string | undefined>();
  const save = async () => {
    const stricter = (risk === 'HIGH' && c.riskLevel !== 'HIGH') || need.some((x) => !c.requiredCredentials.includes(x));
    if (stricter && !(await dialog.confirm({ title: `Limit who gets ${c.name} work?`, body: 'Professionals without what you ask for stop receiving these requests at once.', confirmLabel: 'Save', danger: true }))) return;
    try {
      const r = await setCategoryControls(c.id, { riskLevel: risk, requiredCredentials: need, safetyTips: clean(tips) });
      setMsg(`Saved. ${r.holdingDocuments} of ${r.professionals} active professionals hold the required documents.`);
      onSaved();
    } catch (e) { setMsg(errText(e)); }
  };
  return (
    <fieldset className="rule">
      <legend>Who gets this work</legend>
      <div className="row-actions" style={{ alignItems: 'center' }}>
        <label className="text-muted">Risk <select value={risk} disabled={!editable} onChange={(e) => setRisk(e.target.value)}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
        {CREDENTIALS.map(([k, label]) => (
          <label key={k} className="text-muted"><input type="checkbox" disabled={!editable} checked={need.includes(k)} onChange={(e) => setNeed(e.target.checked ? [...need, k] : need.filter((x) => x !== k))} /> needs {label}</label>
        ))}
      </div>
      {need.length ? <p className="text-muted">Gas and water emergencies (SOS) do not ask for these documents, so someone can always be sent. Electrical emergencies do.</p> : null}
      {risk === 'HIGH' ? <p className="text-muted">High risk: only verified professionals with no unresolved safety report. A photo before and after, or a stated reason, is always required, even when the photo switch is off. Customers see these tips:</p> : null}
      {risk === 'HIGH' ? <div className="row-actions">{LANGS.map(([code, label]) => <textarea key={code} className="reason-input" rows={2} dir={code === 'en' ? 'ltr' : 'rtl'} style={{ flex: 1, minWidth: 200 }} placeholder={`Safety tips (${label})`} aria-label={`Safety tips ${label}`} disabled={!editable} value={tips[code] ?? ''} onChange={(e) => setTips({ ...tips, [code]: e.target.value })} />)}</div> : null}
      {editable ? <button className="btn btn-sm btn-primary" onClick={save}>Save controls</button> : <p className="text-muted">Only a Super Admin can change these.</p>}
      {msg ? <p className="text-muted" role="status">{msg}</p> : null}
    </fieldset>
  );
}

/** One line per answer: value | English | Urdu | Arabic. */
const toLines = (o: AdminQuestion['options']) => (o ?? []).map((x) => [x.value, x.label.en, x.label.ur ?? '', x.label.ar ?? ''].join(' | ')).join('\n');
const fromLines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
  const [value, en, ur, ar] = l.split('|').map((x) => x.trim());
  return { value, label: { en: en || value, ...(ur ? { ur } : {}), ...(ar ? { ar } : {}) } };
});

function QuestionRow({ c, q, onSaved }: { c: AdminCategory; q?: AdminQuestion; onSaved: () => void }) {
  const { can } = useStaff();
  const [key, setKey] = useState(q?.key ?? '');
  const [type, setType] = useState(q?.type ?? 'SINGLE');
  const [label, setLabel] = useState<Words>(q?.label ?? {});
  const [options, setOptions] = useState(toLines(q?.options ?? null));
  const [issueCode, setIssueCode] = useState(q?.issueCode ?? '');
  const [required, setRequired] = useState(q?.required ?? false);
  const [order, setOrder] = useState(String(q?.sortOrder ?? 0));
  const [active, setActive] = useState(q?.isActive ?? true);
  const [msg, setMsg] = useState<string | undefined>();
  const choice = type === 'SINGLE' || type === 'MULTI';
  const save = async () => {
    if (!key.trim() || !label.en?.trim()) return setMsg('Needs a key and the English question.');
    try {
      await saveQuestion(c.id, { key: key.trim(), type, label: clean(label), issueCode: issueCode || undefined, options: choice ? fromLines(options) : undefined, required, sortOrder: Number(order) || 0, isActive: active });
      setMsg('Saved'); if (!q) { setKey(''); setLabel({}); setOptions(''); } onSaved();
    } catch (e) { setMsg(errText(e)); }
  };
  return (
    <fieldset className="rule">
      <legend>{q ? q.key : 'New question'}</legend>
      <div className="row-actions" style={{ marginBottom: 6 }}>
        {q ? null : <input className="reason-input mono" style={{ width: 180 }} placeholder="key, e.g. floor" aria-label="Question key" value={key} onChange={(e) => setKey(e.target.value.toLowerCase())} />}
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Answer type">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={issueCode} onChange={(e) => setIssueCode(e.target.value)} aria-label="Only for the problem"><option value="">Asked always</option>{c.issues.map((i) => <option key={i.id} value={i.code}>Only for: {i.name}</option>)}</select>
        <label className="text-muted"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} /> must answer</label>
        <label className="text-muted"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> asked</label>
        <input className="reason-input" style={{ width: 70 }} inputMode="numeric" aria-label="Order" title="Order" value={order} onChange={(e) => setOrder(e.target.value)} />
      </div>
      <div className="row-actions">{LANGS.map(([code, name]) => <input key={code} className="reason-input" dir={code === 'en' ? 'ltr' : 'rtl'} style={{ flex: 1, minWidth: 180 }} placeholder={`Question (${name})`} aria-label={`Question ${name}`} value={label[code] ?? ''} onChange={(e) => setLabel({ ...label, [code]: e.target.value })} />)}</div>
      {choice ? <textarea className="reason-input mono" rows={3} style={{ width: '100%', marginTop: 6 }} aria-label="Answers" placeholder={'One answer per line: value | English | Urdu | Arabic\nground | Ground floor'} value={options} onChange={(e) => setOptions(e.target.value)} /> : null}
      {can('catalog.edit') ? <button className="btn btn-sm btn-primary" style={{ marginTop: 6 }} onClick={save}>{q ? 'Save question' : 'Add question'}</button> : null}
      {msg ? <span className="text-muted" role="status"> {msg}</span> : null}
    </fieldset>
  );
}

export function Questions({ c, onSaved, embedded = false }: { c: AdminCategory; onSaved: () => void; embedded?: boolean }) {
  const { can } = useStaff();
  const [open, setOpen] = useState(embedded);
  const body = (
    <>
      {!c.questions.length && !can('catalog.edit') ? <p className="text-muted">No questions yet.</p> : null}
      {c.questions.map((q) => <QuestionRow key={q.id} c={c} q={q} onSaved={onSaved} />)}
      {can('catalog.edit') ? <QuestionRow c={c} onSaved={onSaved} /> : null}
    </>
  );
  if (embedded) return body;
  return (
    <>
      <button className="btn btn-sm btn-ghost" aria-expanded={open} onClick={() => setOpen(!open)}>Questions when requesting ({c.questions.length})</button>
      {open ? body : null}
    </>
  );
}
