import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { ApiError } from '../api';
import ThemeToggle from '../components/ThemeToggle';
import { useTheme } from '../theme';
import './Pages.css';

type Step = { kind: 'password' } | { kind: 'code' };

/** Staff sign-in: email + password, then a 6-digit authenticator code only if already enrolled. */
export default function Login() {
  const { signIn } = useAuth();
  const { resolved } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'password' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const message = (err: unknown) =>
    err instanceof ApiError ? (err.status === 429 ? 'Too many tries. Please wait a minute.' : err.message) : 'Could not reach the server.';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await signIn(email, password, step.kind === 'code' ? code : undefined);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOTP_REQUIRED') setStep({ kind: 'code' });
      else setError(message(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <div className="login-theme"><ThemeToggle /></div>
      <form className="card login-card" onSubmit={submit}>
        <div className="login-brand">
          <img
            className="login-wordmark"
            src={resolved === 'dark' ? '/logo-dark.png?v=3' : '/logo-light.png?v=3'}
            alt="Trova"
            height={48}
          />
          <p className="page-subtitle">Staff console · Find the right pro</p>
        </div>
        {step.kind === 'password' ? (
          <>
            <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </>
        ) : null}
        {step.kind === 'code' ? (
          <label>
            Authenticator code (or a recovery code)
            <input inputMode="text" autoComplete="one-time-code" required autoFocus maxLength={11} value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
        ) : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Checking…' : step.kind === 'password' ? 'Sign in' : 'Continue'}</button>
        {step.kind !== 'password' ? <button type="button" className="btn btn-ghost" onClick={() => { setStep({ kind: 'password' }); setCode(''); }}>Back</button> : null}
      </form>
    </div>
  );
}
