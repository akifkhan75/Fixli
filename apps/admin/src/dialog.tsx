import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import './pages/Pages.css';

interface Request {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Ask for text before confirming; its minimum length. */
  reason?: { label: string; min: number };
  /** A notice has only one button. */
  noticeOnly?: boolean;
  done: (answer: string | null) => void;
}

export interface Dialogs {
  /** The typed reason, or null when cancelled. */
  reason: (o: { title: string; label?: string; confirmLabel?: string; danger?: boolean; body?: ReactNode }) => Promise<string | null>;
  confirm: (o: { title: string; confirmLabel?: string; danger?: boolean; body?: ReactNode }) => Promise<boolean>;
  notice: (o: { title: string; body?: ReactNode }) => Promise<void>;
}

const Ctx = createContext<Dialogs | null>(null);

/** One modal at a time, on the browser's own <dialog>: focus stays inside and Escape cancels. */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Request | null>(null);
  const open = useCallback((r: Omit<Request, 'done'>) => new Promise<string | null>((resolve) => {
    setCurrent((before) => { before?.done(null); return { ...r, done: resolve }; });
  }), []);

  const reason: Dialogs['reason'] = useCallback((o) => open({ title: o.title, body: o.body, danger: o.danger, confirmLabel: o.confirmLabel ?? 'Confirm', reason: { label: o.label ?? 'Reason', min: 3 } }), [open]);
  const confirm: Dialogs['confirm'] = useCallback(async (o) => (await open({ title: o.title, body: o.body, danger: o.danger, confirmLabel: o.confirmLabel ?? 'Confirm' })) !== null, [open]);
  const notice: Dialogs['notice'] = useCallback(async (o) => { await open({ title: o.title, body: o.body, confirmLabel: 'Close', noticeOnly: true }); }, [open]);
  const [value] = useState(() => ({ reason, confirm, notice }));

  return (
    <Ctx.Provider value={value}>
      {children}
      {current ? <Modal request={current} close={(answer) => { current.done(answer); setCurrent(null); }} /> : null}
    </Ctx.Provider>
  );
}

function Modal({ request: r, close }: { request: Request; close: (answer: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, [r]);
  const short = !!r.reason && text.trim().length < r.reason.min;
  const submit = (e: FormEvent) => { e.preventDefault(); if (!short) close(text.trim()); };
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); close(null); }}>
      <form onSubmit={submit}>
        <h2 id="dialog-title">{r.title}</h2>
        {r.body ? <div className="dialog-body">{r.body}</div> : null}
        {r.reason ? (
          <label>{r.reason.label}
            <textarea className="reason-input" rows={3} autoFocus value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        ) : null}
        <div className="row-actions dialog-buttons">
          {r.noticeOnly ? null : <button type="button" className="btn btn-ghost" onClick={() => close(null)}>Cancel</button>}
          <button type="submit" className={`btn ${r.danger ? 'btn-danger' : 'btn-primary'}`} disabled={short}>{r.confirmLabel}</button>
        </div>
      </form>
    </dialog>
  );
}

export function useDialog(): Dialogs {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDialog must be inside DialogProvider');
  return v;
}
