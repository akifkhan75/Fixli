import { useState } from 'react';
import { getAiHelpers, type AiDraft } from '../api';
import { useLoad } from '../hooks';
import { errText } from '../ui';

/** A draft on request. Shows nothing at all while the helpers are switched off. */
export function AiDraftButton({ label, make }: { label: string; make: () => Promise<AiDraft> }) {
  const helpers = useLoad(getAiHelpers);
  const [draft, setDraft] = useState<AiDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | undefined>();
  if (!helpers.data?.enabled) return null;
  return (
    <div style={{ margin: '8px 0' }}>
      <button className="btn btn-sm btn-ghost" disabled={busy} onClick={async () => { setBusy(true); setErr(undefined); try { setDraft(await make()); } catch (e) { setErr(errText(e)); } finally { setBusy(false); } }}>{busy ? 'Writing…' : label}</button>
      {err ? <p className="form-error" role="alert">{err}</p> : null}
      {draft ? <div className="rule" role="status"><strong>{draft.note}</strong><p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{draft.draft}</p></div> : null}
    </div>
  );
}
