import { useState } from 'react';
import { revealContact } from './api';
import { useStaff } from './staff';
import { errText } from './ui';

/** A full phone number, only on request and only with pii.view. The server records every view. */
export function RevealPhone({ userId }: { userId: string }) {
  const { can } = useStaff();
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  if (!can('pii.view')) return null;
  if (phone) return <p><a href={`tel:${phone}`}>{phone}</a></p>;
  return (
    <>
      <button className="btn btn-sm btn-ghost" onClick={async () => { setError(undefined); try { setPhone((await revealContact(userId)).phone ?? 'No phone'); } catch (e) { setError(errText(e)); } }}>Show phone (recorded)</button>
      {error ? <p className="form-error">{error}</p> : null}
    </>
  );
}
