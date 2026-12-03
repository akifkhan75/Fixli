import { useState } from 'react';
import QRCode from 'qrcode';
import { beginTotpEnable, changePassword, confirmTotpEnable } from '../api';
import { useStaff } from '../staff';
import { errText, Section, when } from '../ui';
import './Pages.css';

export default function Account() {
  const { me, reloadMe } = useStaff();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [totpBusy, setTotpBusy] = useState(false);
  const [totpError, setTotpError] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpQr, setTotpQr] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== again) return setMsg({ ok: false, text: 'The new passwords do not match.' });
    setBusy(true); setMsg(null);
    try {
      await changePassword(current, next);
      setCurrent(''); setNext(''); setAgain('');
      setMsg({ ok: true, text: 'Password changed. Your other sessions were signed out.' });
    } catch (err) { setMsg({ ok: false, text: errText(err) }); } finally { setBusy(false); }
  };

  const startTotp = async () => {
    setTotpBusy(true); setTotpError(null); setRecoveryCodes(null);
    try {
      const { secret, otpauthUrl } = await beginTotpEnable();
      setTotpSecret(secret);
      setTotpQr(await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 220 }));
    } catch (err) {
      setTotpError(errText(err));
    } finally {
      setTotpBusy(false);
    }
  };

  const confirmTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true); setTotpError(null);
    try {
      const { recoveryCodes: codes } = await confirmTotpEnable(totpCode.replace(/\s/g, ''));
      setRecoveryCodes(codes);
      setTotpSecret(null); setTotpQr(null); setTotpCode('');
      await reloadMe();
    } catch (err) {
      setTotpError(errText(err));
    } finally {
      setTotpBusy(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header"><h1 className="page-title">My account</h1></div>
      <Section title="You">
        <div className="detail-grid">
          <div><p className="text-muted">Name</p><p>{me?.name}</p></div>
          <div><p className="text-muted">Email</p><p>{me?.email}</p></div>
          <div><p className="text-muted">Roles</p><p>{me?.adminRoles.join(', ') || '–'}</p></div>
          <div><p className="text-muted">Two-step sign-in</p><p>{me?.totpEnabledAt ? `On since ${when(me.totpEnabledAt)}` : 'Off'}</p></div>
        </div>
      </Section>
      <Section title="Two-step sign-in">
        {me?.totpEnabledAt ? (
          <p className="text-muted">An authenticator app is required each time you sign in. Ask another Super Admin to reset it if you lose access.</p>
        ) : recoveryCodes ? (
          <>
            <p>Save these recovery codes somewhere safe. Each works once if you lose your phone. They are shown only now.</p>
            <pre className="recovery-codes" aria-label="Recovery codes">{recoveryCodes.join('\n')}</pre>
            <button type="button" className="btn btn-primary" onClick={() => setRecoveryCodes(null)}>Done</button>
          </>
        ) : totpQr ? (
          <form onSubmit={confirmTotp} className="login-card" style={{ padding: 0, background: 'none' }}>
            <p>Scan this code with Google Authenticator, Microsoft Authenticator, or 1Password, then enter the 6 digits it shows.</p>
            <img src={totpQr} alt="Authenticator QR code" width={220} height={220} />
            {totpSecret ? <p className="mono">Can't scan? Enter this key: <code>{totpSecret.match(/.{1,4}/g)?.join(' ')}</code></p> : null}
            <label>Code from the app<input inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={totpCode} onChange={(e) => setTotpCode(e.target.value)} /></label>
            {totpError ? <p className="form-error" role="alert">{totpError}</p> : null}
            <button className="btn btn-primary" disabled={totpBusy}>{totpBusy ? 'Checking…' : 'Turn on two-step'}</button>
            <button type="button" className="btn" onClick={() => { setTotpQr(null); setTotpSecret(null); setTotpCode(''); setTotpError(null); }}>Cancel</button>
          </form>
        ) : (
          <>
            <p className="text-muted">Optional. After you turn this on, sign-in needs a code from your authenticator app.</p>
            {totpError ? <p className="form-error" role="alert">{totpError}</p> : null}
            <button type="button" className="btn btn-primary" disabled={totpBusy} onClick={() => void startTotp()}>
              {totpBusy ? 'Preparing…' : 'Set up authenticator'}
            </button>
          </>
        )}
      </Section>
      <Section title="Change password">
        <form onSubmit={submit} className="login-card" style={{ padding: 0, background: 'none' }}>
          <label>Current password<input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></label>
          <label>New password<input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required /></label>
          <label>New password again<input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required /></label>
          {msg ? <p className={msg.ok ? 'text-muted' : 'form-error'} role="status">{msg.text}</p> : null}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
        </form>
      </Section>
    </div>
  );
}
