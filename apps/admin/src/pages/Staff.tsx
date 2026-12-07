import { useMemo, useState } from 'react';
import {
  createStaff, getRbac, listStaff, reactivateStaff, resetStaff2fa, setStaffRoles, suspendStaff,
  type RbacRole, type StaffRow,
} from '../api';
import { useLoad } from '../hooks';
import { useStaff } from '../staff';
import { Badge, errText, Failed, Loading, PageHeader, ReasonButton, Section, when } from '../ui';
import './Pages.css';

function RolePicker({
  roles, value, onChange,
}: { roles: RbacRole[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="role-picker">
      {roles.map((r) => {
        const checked = value.includes(r.id);
        return (
          <label key={r.id} className={`role-chip ${checked ? 'is-on' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => onChange(e.target.checked ? [...value, r.id] : value.filter((x) => x !== r.id))}
            />
            <span className="role-chip-name">{r.id}</span>
            <span className="role-chip-desc">{r.description}</span>
          </label>
        );
      })}
    </div>
  );
}

function EditRoles({
  s, roles, onDone,
}: { s: StaffRow; roles: RbacRole[]; onDone: () => void }) {
  const [next, setNext] = useState(s.adminRoles);
  const [err, setErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  return (
    <div className="staff-edit">
      <RolePicker roles={roles} value={next} onChange={setNext} />
      <div className="row-actions">
        <button
          className="btn btn-sm btn-primary"
          disabled={!next.length || busy}
          onClick={async () => {
            setBusy(true); setErr(undefined);
            try { await setStaffRoles(s.id, next); onDone(); }
            catch (e) { setErr(errText(e)); }
            finally { setBusy(false); }
          }}
        >{busy ? 'Saving…' : 'Save roles'}</button>
        <button className="btn btn-sm btn-ghost" onClick={onDone}>Cancel</button>
      </div>
      {err ? <p className="form-error">{err}</p> : null}
    </div>
  );
}

export default function Staff() {
  const { me } = useStaff();
  const staff = useLoad(listStaff);
  const rbac = useLoad(getRbac);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [roles, setRoles] = useState<string[]>([]);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tab, setTab] = useState<'people' | 'matrix'>('people');

  const roleCatalog = rbac.data?.roles ?? [];
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (staff.data ?? []).filter((s) => {
      if (statusFilter && s.status !== statusFilter) return false;
      if (roleFilter && !s.adminRoles.includes(roleFilter)) return false;
      if (!needle) return true;
      return s.name.toLowerCase().includes(needle) || (s.email ?? '').toLowerCase().includes(needle);
    });
  }, [staff.data, q, roleFilter, statusFilter]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roles.length) return setErr('Pick at least one role.');
    setBusy(true); setErr(undefined);
    try {
      const r = await createStaff(email.trim(), name.trim(), roles);
      setCreated({ email: email.trim(), password: r.temporaryPassword });
      setEmail(''); setName(''); setRoles([]);
      await staff.reload();
    } catch (x) { setErr(errText(x)); }
    finally { setBusy(false); }
  };

  const loading = (staff.loading && !staff.data) || (rbac.loading && !rbac.data);
  const error = staff.error || rbac.error;

  return (
    <div className="page-container">
      <PageHeader
        title="Staff & access"
        subtitle="Invite operators, assign roles, and review what each role can do."
        actions={
          <div className="segmented" role="tablist" aria-label="Staff views">
            <button type="button" className={tab === 'people' ? 'is-on' : ''} onClick={() => setTab('people')}>People</button>
            <button type="button" className={tab === 'matrix' ? 'is-on' : ''} onClick={() => setTab('matrix')}>Role matrix</button>
          </div>
        }
      />

      {loading ? <Loading /> : error && !staff.data && !rbac.data ? (
        <Failed message={error} retry={() => { void staff.reload(); void rbac.reload(); }} />
      ) : tab === 'matrix' ? (
        <Section title="Roles and permissions">
          <p className="text-muted section-lead">Permissions are assigned only through roles. Super Admin receives every permission.</p>
          <div className="rbac-grid">
            {roleCatalog.map((role) => (
              <article key={role.id} className="rbac-card">
                <header>
                  <h3>{role.id}</h3>
                  <span className="rbac-count">{role.permissions.length} permissions</span>
                </header>
                <p>{role.description}</p>
                <ul>
                  {role.permissions.map((p) => <li key={p}><code>{p}</code></li>)}
                </ul>
              </article>
            ))}
          </div>
        </Section>
      ) : (
        <>
          <Section title="Invite staff">
            {created ? (
              <div className="state-box credential-box">
                <p>Give <strong>{created.email}</strong> this temporary password in person or by phone. It is shown <strong>once</strong>. They should set up two-step sign-in from My account, then change the password.</p>
                <div className="recovery-codes">{created.password}</div>
                <button className="btn btn-ghost btn-sm" onClick={() => setCreated(null)}>I've passed it on</button>
              </div>
            ) : (
              <form onSubmit={add} className="staff-form">
                <div className="toolbar">
                  <input className="reason-input" type="email" placeholder="Work email" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Work email" />
                  <input className="reason-input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} aria-label="Full name" />
                </div>
                {roleCatalog.length ? <RolePicker roles={roleCatalog} value={roles} onChange={setRoles} /> : <p className="text-muted">Loading roles…</p>}
                <div className="row-actions">
                  <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add staff member'}</button>
                </div>
                {err ? <p className="form-error" role="alert">{err}</p> : null}
              </form>
            )}
          </Section>

          <div className="toolbar filters-bar">
            <input className="reason-input" style={{ flex: 1, minWidth: 200 }} placeholder="Search name or email…" aria-label="Search staff" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role">
              <option value="">All roles</option>
              {roleCatalog.map((r) => <option key={r.id} value={r.id}>{r.id}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="">Any status</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>

          <div className="card glass-panel table-card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Roles</th>
                  <th>Two-step</th>
                  <th>Last sign-in</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {!filtered.length ? (
                  <tr><td colSpan={5} className="empty-cell">No staff match these filters.</td></tr>
                ) : filtered.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="cell-title">{s.name}{s.id === me?.id ? ' · You' : ''}</div>
                      <div className="text-muted">{s.email}</div>
                      <div className="row-actions" style={{ marginTop: 4 }}><Badge value={s.status} /></div>
                    </td>
                    <td>
                      {editing === s.id && roleCatalog.length ? (
                        <EditRoles s={s} roles={roleCatalog} onDone={() => { setEditing(null); void staff.reload(); }} />
                      ) : (
                        <div className="role-tags">{s.adminRoles.map((r) => <span key={r} className="role-tag">{r}</span>)}</div>
                      )}
                    </td>
                    <td>{s.totpEnabledAt ? <span className="role-tag">On</span> : <span className="text-muted">Not set up</span>}</td>
                    <td>{when(s.lastLoginAt)}</td>
                    <td>
                      {s.id === me?.id ? <span className="text-muted">Manage your own account under My account</span> : (
                        <div className="row-actions">
                          {editing !== s.id ? <button className="btn btn-sm btn-ghost" onClick={() => setEditing(s.id)}>Change roles</button> : null}
                          {s.totpEnabledAt ? (
                            <ReasonButton
                              danger
                              label="Reset two-step"
                              ask={`Why reset ${s.name}'s two-step sign-in? They are signed out and must set it up again.`}
                              onConfirm={async (r) => { await resetStaff2fa(s.id, r); await staff.reload(); }}
                            />
                          ) : null}
                          {s.status === 'SUSPENDED' ? (
                            <ReasonButton
                              label="Reactivate"
                              ask={`Why reactivate ${s.name}?`}
                              onConfirm={async (r) => { await reactivateStaff(s.id, r); await staff.reload(); }}
                            />
                          ) : (
                            <ReasonButton
                              danger
                              label="Suspend"
                              ask={`Why suspend ${s.name}? They are signed out everywhere.`}
                              onConfirm={async (r) => { await suspendStaff(s.id, r); await staff.reload(); }}
                            />
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
