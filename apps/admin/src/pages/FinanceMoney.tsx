import { useState } from 'react';
import {
  decideChargeback, failPayout, getCountryConfig, getReconciliation, listChargebacks, listPayouts, listRefunds, logChargeback, money, parseMajor, recordPayout, refundPayment,
  type BalanceRow, type ChargebackRow, type ProjectPaymentRow, type Reconciliation,
} from '../api';
import { useDialog } from '../dialog';
import { useLoad, usePaged } from '../hooks';
import { useStaff } from '../staff';
import { Badge, errText, Failed, Loading, LoadMore, ReasonButton, when } from '../ui';

const label = (v: string) => v.replace(/_/g, ' ').toLowerCase();
const empty = (cols: number, text: string) => <tr><td colSpan={cols} style={{ textAlign: 'center', padding: 32 }}>{text}</td></tr>;

/** Record money sent to a professional Trova owes. */
export function PayoutForm({ worker, onDone }: { worker: BalanceRow; onDone: () => void }) {
  const dialog = useDialog();
  const config = useLoad(() => getCountryConfig(worker.user.countryCode ?? 'PK'), [worker.id]);
  const owed = -worker.ledgerBalance;
  const [amount, setAmount] = useState(String(owed / 100));
  const [rail, setRail] = useState('');
  const [reference, setReference] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | undefined>();
  if (owed <= 0) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const minor = parseMajor(amount);
    if (minor == null || minor <= 0 || minor > owed) return setErr(`Enter an amount up to ${money(owed, worker.currency)}.`);
    if (!rail) return setErr('Choose how it was paid.');
    if (reference.trim().length < 3) return setErr('Enter the transaction reference.');
    if (!(await dialog.confirm({ title: `Record ${money(minor, worker.currency)} paid to ${worker.user.name}?`, body: `Only record money that has already been sent. Reference ${reference.trim()}`, confirmLabel: 'Record payout' }))) return;
    setBusy(true); setErr(undefined);
    try { await recordPayout(worker.id, { amount: minor, rail, reference: reference.trim(), idempotencyKey: key }); setReference(''); setKey(crypto.randomUUID()); onDone(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <form className="row-actions" style={{ marginBottom: 12 }} onSubmit={submit}>
      <input className="reason-input" style={{ width: 140 }} aria-label="Payout amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <select value={rail} onChange={(e) => setRail(e.target.value)} aria-label="Paid by"><option value="">Paid by…</option>{config.data?.settlementRails.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
      <input className="reason-input" style={{ flex: 1, minWidth: 180 }} placeholder="Transaction reference" aria-label="Transaction reference" value={reference} onChange={(e) => setReference(e.target.value)} />
      <button className="btn btn-sm btn-primary" disabled={busy}>{busy ? '…' : 'Record payout'}</button>
      {err || config.error ? <p className="form-error" role="alert">{err ?? config.error}</p> : null}
    </form>
  );
}

export function Payouts() {
  const { can } = useStaff();
  const [status, setStatus] = useState('');
  const list = usePaged((cursor) => listPayouts({ status: status || undefined, cursor }), [status]);
  const { data, loading, error, reload, items } = list;
  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;
  return (
    <>
      <p className="text-muted">Record a new payout under “What Trova owes”.</p>
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" style={{ marginBottom: 12 }}><option value="">All payouts</option><option value="RECORDED">paid</option><option value="FAILED">failed</option></select>
      <table className="data-table">
        <thead><tr><th>Professional</th><th>Amount</th><th>Paid by</th><th>Reference</th><th>Status</th><th>When</th><th /></tr></thead>
        <tbody>{!items.length ? empty(7, 'No payouts.') : items.map((p) => (
          <tr key={p.id}>
            <td>{p.worker.user.name}</td><td>{money(p.amount, p.currency)}</td><td>{p.rail}</td><td className="mono"><code>{p.reference}</code></td>
            <td><Badge value={p.status} />{p.failReason ? <div className="text-muted">{p.failReason}</div> : null}</td><td>{when(p.createdAt)}</td>
            <td>{p.status === 'RECORDED' && can('finance.settle') ? <ReasonButton danger label="It failed" ask="Why did this payment not arrive? Trova will owe the money again." onConfirm={async (r) => { await failPayout(p.id, r); await reload(); }} /> : null}</td>
          </tr>
        ))}</tbody>
      </table>
      <LoadMore list={list} />
    </>
  );
}

/** Refund or log a chargeback for one card payment. */
export function CardPaymentActions({ payment, onDone }: { payment: ProjectPaymentRow; onDone: () => void }) {
  const left = payment.amount - payment.refundedAmount;
  const [mode, setMode] = useState<'refund' | 'chargeback' | null>(null);
  const [amount, setAmount] = useState(String(left / 100));
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [key] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | undefined>();
  const dialog = useDialog();
  const { can } = useStaff();
  if (!can('finance.adjust') || payment.method !== 'CARD' || !['HELD', 'RELEASED'].includes(payment.status) || left <= 0) return null;
  if (!mode) {
    return <div className="row-actions"><button className="btn btn-sm btn-ghost" onClick={() => setMode('refund')}>Refund</button><button className="btn btn-sm btn-ghost" onClick={() => setMode('chargeback')}>Chargeback</button></div>;
  }
  const refunding = mode === 'refund';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const minor = parseMajor(amount);
    if (minor == null || minor <= 0 || minor > left) return setErr(`Enter an amount up to ${money(left, payment.currency)}.`);
    if (reason.trim().length < 3) return setErr('Say why.');
    if (refunding) {
      const effect = payment.status === 'RELEASED' ? 'The money was released: the professional will owe it back.'
        : minor === left ? 'This is all that is left: the stage is cancelled.' : 'The professional is credited this much less when the stage is approved.';
      if (!(await dialog.confirm({ title: `Refund ${money(minor, payment.currency)} to the customer's card?`, body: effect, confirmLabel: 'Refund', danger: true }))) return;
    }
    setBusy(true); setErr(undefined);
    try {
      if (refunding) {
        const r = await refundPayment(payment.id, { amount: minor, reason: reason.trim(), idempotencyKey: key });
        if (r.status === 'PENDING') await dialog.notice({ title: 'Refund recorded, not sent yet', body: 'The card provider did not accept it. It is retried automatically; see the Refunds tab.' });
      } else await logChargeback(payment.id, { amount: minor, reason: reason.trim(), evidence: evidence.trim() || undefined });
      setMode(null); onDone();
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <form style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }} onSubmit={submit}>
      <strong>{refunding ? 'Refund' : 'Log a chargeback'}</strong>
      <input className="reason-input" aria-label="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <input className="reason-input" aria-label="Reason" placeholder="Why" value={reason} onChange={(e) => setReason(e.target.value)} />
      {refunding ? null : <input className="reason-input" aria-label="Case number or evidence" placeholder="Case number, evidence sent (optional)" value={evidence} onChange={(e) => setEvidence(e.target.value)} />}
      <div className="row-actions"><button className="btn btn-sm btn-primary" disabled={busy}>{busy ? '…' : refunding ? 'Send refund' : 'Save'}</button><button type="button" className="btn btn-sm btn-ghost" onClick={() => { setMode(null); setErr(undefined); }}>Cancel</button></div>
      {err ? <p className="form-error" role="alert">{err}</p> : null}
    </form>
  );
}

export function Refunds() {
  const [status, setStatus] = useState('');
  const list = usePaged((cursor) => listRefunds({ status: status || undefined, cursor }), [status]);
  const { data, loading, error, reload, items } = list;
  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;
  return (
    <>
      <p className="text-muted">Staff refunds. Start one under “Project payments”.</p>
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" style={{ marginBottom: 12 }}><option value="">All refunds</option><option value="PENDING">not sent yet</option><option value="SENT">sent</option></select>
      <table className="data-table">
        <thead><tr><th>Project · stage</th><th>Amount</th><th>Why</th><th>Status</th><th>When</th></tr></thead>
        <tbody>{!items.length ? empty(5, 'No refunds.') : items.map((r) => (
          <tr key={r.id}>
            <td>{r.projectPayment.milestone.project.title}<div className="text-muted">{r.projectPayment.milestone.title} · {r.projectPayment.milestone.project.customer.name}</div></td>
            <td>{money(r.amount, r.currency)}{r.afterRelease ? <div className="text-muted">after release</div> : null}</td><td>{r.reason}</td>
            <td><Badge value={r.status} />{r.lastError ? <div className="form-error">{r.lastError}</div> : null}</td><td>{when(r.createdAt)}</td>
          </tr>
        ))}</tbody>
      </table>
      <LoadMore list={list} />
    </>
  );
}

function Decide({ c, onDone }: { c: ChargebackRow; onDone: () => void }) {
  const dialog = useDialog();
  const released = c.projectPayment.status === 'RELEASED';
  const decide = async (status: 'WON' | 'LOST', chargeProfessional?: boolean) => {
    const title = status === 'WON' ? 'Chargeback won' : chargeProfessional ? 'Lost: charge the professional' : released ? 'Lost: Trova bears it' : 'Chargeback lost';
    const note = await dialog.reason({ title, label: 'What happened', danger: status === 'LOST', body: status === 'LOST' && !released ? 'The held money is gone: less is released, or the stage is cancelled.' : undefined });
    if (!note) return;
    try { await decideChargeback(c.id, { status, chargeProfessional, note }); onDone(); } catch (e) { await dialog.notice({ title: 'That did not work', body: errText(e) }); }
  };
  return (
    <div className="row-actions">
      <button className="btn btn-sm btn-ghost" onClick={() => decide('WON')}>Won</button>
      {released ? <>
        <button className="btn btn-sm btn-danger" onClick={() => decide('LOST', true)}>Lost, charge professional</button>
        <button className="btn btn-sm btn-ghost" onClick={() => decide('LOST', false)}>Lost, Trova pays</button>
      </> : <button className="btn btn-sm btn-danger" onClick={() => decide('LOST')}>Lost</button>}
    </div>
  );
}

export function Chargebacks() {
  const { can } = useStaff();
  const [status, setStatus] = useState('OPEN');
  const list = usePaged((cursor) => listChargebacks({ status: status || undefined, cursor }), [status]);
  const { data, loading, error, reload, items } = list;
  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;
  return (
    <>
      <p className="text-muted">Logged by hand from the card provider's notices. Log one under “Project payments”.</p>
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" style={{ marginBottom: 12 }}><option value="OPEN">open</option><option value="WON">won</option><option value="LOST">lost</option><option value="">All</option></select>
      <table className="data-table">
        <thead><tr><th>Project · stage</th><th>Amount</th><th>Reason</th><th>Status</th><th>Logged</th><th /></tr></thead>
        <tbody>{!items.length ? empty(6, 'No chargebacks.') : items.map((c) => (
          <tr key={c.id}>
            <td>{c.projectPayment.milestone.project.title}<div className="text-muted">{c.projectPayment.milestone.title} · {c.projectPayment.milestone.project.customer.name}</div></td>
            <td>{money(c.amount, c.currency)}</td><td>{c.reason}{c.evidence ? <div className="text-muted">{c.evidence}</div> : null}</td>
            <td><Badge value={c.status} />{c.chargedProfessional ? <div className="text-muted">charged to professional</div> : null}{c.decisionNote ? <div className="text-muted">{c.decisionNote}</div> : null}</td>
            <td>{when(c.createdAt)}</td><td>{c.status === 'OPEN' && can('finance.adjust') ? <Decide c={c} onDone={reload} /> : null}</td>
          </tr>
        ))}</tbody>
      </table>
      <LoadMore list={list} />
    </>
  );
}

/** A CSV cell: quoted, and never read as a formula by a spreadsheet. */
const cell = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

function download(r: Reconciliation, from: string, to: string) {
  const rows: unknown[][] = [
    ['section', 'name', 'id', 'expected (minor units)', 'actual (minor units)', 'note'],
    ...Object.entries(r.totals).map(([k, v]) => ['total', k, '', '', v, '']),
    ...Object.entries(r.ledger).map(([k, v]) => ['ledger', k, '', '', v, '']),
    ...r.mismatches.map((m) => ['mismatch', m.kind, `${m.entity} ${m.id}`, m.expected, m.actual, m.message]),
  ];
  const url = URL.createObjectURL(new Blob([rows.map((x) => x.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = `trova-reconciliation-${from}-${to}.csv`; a.click();
  URL.revokeObjectURL(url);
}

const TOTALS: Record<string, string> = { heldNow: 'Held for customers now', cardReleased: 'Card money released', cashConfirmed: 'Cash confirmed', payouts: 'Paid to professionals', refundsSent: 'Refunds sent', settlements: 'Received from professionals' };

export function ReconciliationReport() {
  // The date as it is here (not in UTC), in the form a date field takes.
  const day = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString('en-CA');
  const [from, setFrom] = useState(() => day(30));
  const [to, setTo] = useState(() => day(0));
  const { data: r, loading, error, reload } = useLoad(() => getReconciliation(new Date(`${from}T00:00:00`).toISOString(), new Date(`${to}T23:59:59`).toISOString()), [from, to]);
  return (
    <>
      <div className="row-actions" style={{ marginBottom: 12, alignItems: 'center' }}>
        <label className="text-muted">From <input className="reason-input" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
        <label className="text-muted">To <input className="reason-input" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
        <button className="btn btn-sm btn-ghost" onClick={reload}>Run again</button>
        {r ? <button className="btn btn-sm btn-primary" onClick={() => download(r, from, to)}>Download CSV</button> : null}
      </div>
      {loading ? <Loading /> : error ? <Failed message={error} retry={reload} /> : r ? (
        <>
          {r.truncated ? <p className="form-error">Too many records for one run: choose a shorter period.</p> : null}
          <table className="data-table"><tbody>
            {Object.entries(r.totals).map(([k, v]) => <tr key={k}><td>{TOTALS[k] ?? k}</td><td>{money(v)}</td></tr>)}
            {Object.entries(r.ledger).map(([k, v]) => <tr key={k}><td className="text-muted">Ledger: {label(k)}</td><td>{money(v)}</td></tr>)}
          </tbody></table>
          <h3 style={{ fontSize: '1rem' }}>{r.mismatches.length ? `${r.mismatches.length} problem(s)` : 'Everything agrees'}</h3>
          {r.mismatches.length ? (
            <table className="data-table"><thead><tr><th>What</th><th>Record</th><th>Should be</th><th>Is</th></tr></thead><tbody>{r.mismatches.map((m) => (
              <tr key={`${m.kind}:${m.id}`}><td>{m.message}</td><td className="mono"><code>{m.entity} {m.id}</code></td><td>{m.expected == null ? '–' : money(m.expected)}</td><td>{m.actual == null ? 'missing' : money(m.actual)}</td></tr>
            ))}</tbody></table>
          ) : null}
        </>
      ) : null}
    </>
  );
}
