import { useEffect, useMemo, useState } from 'react';
import { addService, adminCatalog, createCategory, listPriceBands, money, parseMajor, saveIssue, savePriceBand, updateCategoryContent, updateService, type AdminCategory, type AdminIssue } from '../api';
import { useLoad } from '../hooks';
import { useStaff } from '../staff';
import { Badge, errText, Failed, Loading, Section } from '../ui';
import { Controls, Questions } from './CategoryControls';
import './Pages.css';

const LANGS = [['en', 'English'], ['ur', 'Urdu'], ['ar', 'Arabic']] as const;
type Tr = Record<string, { name?: string }>;
type MainTab = 'categories' | 'prices';
type DetailTab = 'names' | 'controls' | 'services' | 'problems' | 'questions';

const DETAIL_TABS: { id: DetailTab; label: string; count?: (c: AdminCategory) => number }[] = [
  { id: 'names', label: 'Names' },
  { id: 'controls', label: 'Who gets work' },
  { id: 'services', label: 'Services', count: (c) => c.services.length },
  { id: 'problems', label: 'Problems', count: (c) => c.issues.length },
  { id: 'questions', label: 'Questions', count: (c) => c.questions.length },
];

function Names({ value, onChange }: { value: Tr; onChange: (v: Tr) => void }) {
  return (
    <div className="row-actions">
      {LANGS.map(([code, label]) => (
        <input key={code} className="reason-input" dir={code === 'en' ? 'ltr' : 'rtl'} placeholder={label} aria-label={label} value={value[code]?.name ?? ''}
          onChange={(e) => onChange({ ...value, [code]: { name: e.target.value } })} />
      ))}
    </div>
  );
}

function IssueRow({ categoryId, issue, onSaved }: { categoryId: string; issue?: AdminIssue; onSaved: () => void }) {
  const { can } = useStaff();
  const [code, setCode] = useState(issue?.code ?? '');
  const [tr, setTr] = useState<Tr>(issue?.translations ?? (issue ? { en: { name: issue.name } } : {}));
  const [active, setActive] = useState(issue?.isActive ?? true);
  const [msg, setMsg] = useState<string | undefined>();
  const save = async () => {
    const name = tr.en?.name?.trim() || issue?.name;
    if (!name || !code.trim()) return setMsg('Needs a code and an English name.');
    try { await saveIssue(categoryId, { code: code.trim(), name, translations: tr, isActive: active }); setMsg('Saved'); if (!issue) { setCode(''); setTr({}); } onSaved(); } catch (e) { setMsg(errText(e)); }
  };
  return (
    <div className="catalog-edit-row">
      <input className="reason-input mono" style={{ width: 170 }} placeholder="code, e.g. leaking_tap" value={code} disabled={!!issue} onChange={(e) => setCode(e.target.value.toLowerCase())} />
      <Names value={tr} onChange={setTr} />
      <label className="text-muted"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> shown</label>
      {can('catalog.edit') ? <button className="btn btn-sm btn-primary" onClick={save}>{issue ? 'Save' : 'Add problem'}</button> : null}
      {msg ? <span className="text-muted">{msg}</span> : null}
    </div>
  );
}

function ServiceRow({ categoryId, service, onSaved }: { categoryId: string; service?: AdminCategory['services'][number]; onSaved: () => void }) {
  const { can } = useStaff();
  const [tr, setTr] = useState<Tr>(service?.translations ?? (service ? { en: { name: service.name } } : {}));
  const [order, setOrder] = useState(String(service?.sortOrder ?? 0));
  const [msg, setMsg] = useState<string | undefined>();
  const save = async (extra: { isActive?: boolean } = {}) => {
    const name = tr.en?.name?.trim() || service?.name;
    if (!name) return setMsg('Needs an English name.');
    if (!Number.isInteger(Number(order)) || Number(order) < 0) return setMsg('The order is a whole number.');
    const body = { name, translations: tr, sortOrder: Number(order), ...extra };
    try {
      if (service) await updateService(service.id, body); else await addService(categoryId, body);
      setMsg('Saved'); if (!service) { setTr({}); setOrder('0'); } onSaved();
    } catch (e) { setMsg(errText(e)); }
  };
  return (
    <div className="catalog-edit-row">
      <Names value={tr} onChange={setTr} />
      <input className="reason-input" style={{ width: 70 }} inputMode="numeric" aria-label="Order" title="Order" value={order} onChange={(e) => setOrder(e.target.value)} />
      {can('catalog.edit') ? <button className="btn btn-sm btn-primary" onClick={() => save()}>{service ? 'Save' : 'Add service'}</button> : null}
      {can('catalog.edit') && service ? <button className="btn btn-sm btn-ghost" onClick={() => save({ isActive: !service.isActive })}>{service.isActive ? 'Hide' : 'Show'}</button> : null}
      {service && !service.isActive ? <span className="text-muted">hidden</span> : null}
      {msg ? <span className="text-muted">{msg}</span> : null}
    </div>
  );
}

function NewCategory({ onSaved, onCancel }: { onSaved: (id: string) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [msg, setMsg] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  return (
    <form className="catalog-new-category" onSubmit={async (e) => {
      e.preventDefault();
      if (name.trim().length < 2) return setMsg('Give it a name.');
      setBusy(true); setMsg(undefined);
      try {
        const created = await createCategory({ name: name.trim(), description: description.trim() || undefined });
        onSaved(created.id);
      } catch (x) { setMsg(errText(x)); setBusy(false); }
    }}>
      <h3>Add a category</h3>
      <input className="reason-input" placeholder="Name, e.g. PEST_CONTROL" aria-label="Category name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <input className="reason-input" placeholder="Description" aria-label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
      {msg ? <p className="form-error" role="alert">{msg}</p> : null}
      <div className="row-actions">
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add category'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function CategoryDetail({ c, onSaved }: { c: AdminCategory; onSaved: () => void }) {
  const { can } = useStaff();
  const [tab, setTab] = useState<DetailTab>('names');
  const [tr, setTr] = useState<Tr>(c.translations ?? { en: { name: c.name } });
  const [msg, setMsg] = useState<string | undefined>();

  useEffect(() => {
    setTab('names');
    setTr(c.translations ?? { en: { name: c.name } });
    setMsg(undefined);
  }, [c.id, c.translations, c.name]);

  const save = async (body: Parameters<typeof updateCategoryContent>[1]) => {
    try { await updateCategoryContent(c.id, body); setMsg('Saved'); onSaved(); } catch (e) { setMsg(errText(e)); }
  };

  return (
    <div className="catalog-detail">
      <div className="catalog-detail-header">
        <div>
          <h2>{c.translations?.en?.name ?? c.name}</h2>
          <p className="text-muted mono">{c.name}</p>
        </div>
        <div className="row-actions">
          {!c.isActive ? <Badge value="HIDDEN" /> : <Badge value={c.riskLevel} />}
          {can('catalog.edit') ? (
            <button className="btn btn-sm btn-ghost" onClick={() => save({ isActive: !c.isActive })}>
              {c.isActive ? 'Hide category' : 'Show category'}
            </button>
          ) : null}
        </div>
      </div>

      {!c.isActive ? <p className="form-error">Hidden from customers and workers.</p> : null}

      <div className="row-actions catalog-subtabs" role="tablist" aria-label="Category sections">
        {DETAIL_TABS.map((t) => {
          const count = t.count?.(c);
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
              className={`btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab(t.id)}>
              {t.label}{count != null ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      <div className="catalog-detail-body">
        {tab === 'names' ? (
          <>
            <p className="text-muted">Name in each language</p>
            <div className="row-actions" style={{ alignItems: 'center' }}>
              <Names value={tr} onChange={setTr} />
              {can('catalog.edit') ? <button className="btn btn-sm btn-primary" onClick={() => save({ translations: tr })}>Save names</button> : null}
              {msg ? <span className="text-muted">{msg}</span> : null}
            </div>
          </>
        ) : null}
        {tab === 'controls' ? <Controls c={c} onSaved={onSaved} /> : null}
        {tab === 'services' ? (
          <>
            <p className="text-muted">Services customers can pick under this category.</p>
            {c.services.map((s) => <ServiceRow key={s.id} categoryId={c.id} service={s} onSaved={onSaved} />)}
            {can('catalog.edit') ? <ServiceRow categoryId={c.id} onSaved={onSaved} /> : null}
            {!c.services.length && !can('catalog.edit') ? <p className="text-muted">No services yet.</p> : null}
          </>
        ) : null}
        {tab === 'problems' ? (
          <>
            <p className="text-muted">Common problems customers pick when they ask for help.</p>
            {c.issues.map((i) => <IssueRow key={i.id} categoryId={c.id} issue={i} onSaved={onSaved} />)}
            {can('catalog.edit') ? <IssueRow categoryId={c.id} onSaved={onSaved} /> : null}
            {!c.issues.length && !can('catalog.edit') ? <p className="text-muted">No problems yet.</p> : null}
          </>
        ) : null}
        {tab === 'questions' ? <Questions c={c} onSaved={onSaved} embedded /> : null}
      </div>
    </div>
  );
}

function PriceBands({ cats }: { cats: AdminCategory[] }) {
  const { can } = useStaff();
  const { data, loading, error, reload } = useLoad(listPriceBands);
  const [f, setF] = useState({ categoryId: '', issueCode: '', city: '', min: '', max: '', approved: false });
  const [msg, setMsg] = useState<string | undefined>();
  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;
  const catName = (id: string) => cats.find((c) => c.id === id)?.name ?? id;
  const save = async () => {
    const minMinor = parseMajor(f.min); const maxMinor = parseMajor(f.max);
    if (!f.categoryId || !f.city.trim() || minMinor == null || maxMinor == null) return setMsg('Pick a category, a city and both amounts.');
    if (minMinor > maxMinor) return setMsg('The lowest price is above the highest.');
    try { await savePriceBand({ categoryId: f.categoryId, issueCode: f.issueCode || null, city: f.city.trim(), currency: 'PKR', minMinor, maxMinor, approved: f.approved }); setMsg('Saved'); await reload(); } catch (e) { setMsg(errText(e)); }
  };
  return (
    <Section title="Typical price ranges">
      <p className="text-muted">Shown to customers as a guide only once a range is approved and the SHOW_PRICE_BANDS setting is on. Workers always set their own price.</p>
      <table className="data-table">
        <thead><tr><th>Category</th><th>Problem</th><th>City</th><th>Range</th><th>Approved</th></tr></thead>
        <tbody>{(data ?? []).map((b) => (
          <tr key={b.id} className="clickable" onClick={() => setF({ categoryId: b.categoryId, issueCode: b.issueCode ?? '', city: b.city, min: String(b.minMinor / 100), max: String(b.maxMinor / 100), approved: b.approved })}>
            <td>{catName(b.categoryId)}</td><td>{b.issueCode ?? 'any'}</td><td>{b.city}</td><td>{money(b.minMinor, b.currency)} – {money(b.maxMinor, b.currency)}</td><td>{b.approved ? 'Yes' : 'No'}</td>
          </tr>
        ))}</tbody>
      </table>
      {can('catalog.edit') ? (
        <div className="row-actions" style={{ marginTop: 12, alignItems: 'center' }}>
          <select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value, issueCode: '' })} aria-label="Category"><option value="">Category…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={f.issueCode} onChange={(e) => setF({ ...f, issueCode: e.target.value })} aria-label="Problem"><option value="">Any problem</option>{cats.find((c) => c.id === f.categoryId)?.issues.map((i) => <option key={i.id} value={i.code}>{i.name}</option>)}</select>
          <input className="reason-input" style={{ width: 120 }} placeholder="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          <input className="reason-input" style={{ width: 110 }} placeholder="From (PKR)" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />
          <input className="reason-input" style={{ width: 110 }} placeholder="To (PKR)" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} />
          <label className="text-muted"><input type="checkbox" checked={f.approved} onChange={(e) => setF({ ...f, approved: e.target.checked })} /> approved</label>
          <button className="btn btn-sm btn-primary" onClick={save}>Save range</button>
          {msg ? <span className="text-muted">{msg}</span> : null}
        </div>
      ) : null}
    </Section>
  );
}

export default function Catalogue() {
  const { can } = useStaff();
  const { data, loading, error, reload } = useLoad(adminCatalog);
  const [mainTab, setMainTab] = useState<MainTab>('categories');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [showHidden, setShowHidden] = useState(true);

  const sorted = useMemo(() => {
    const list = [...(data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    const q = query.trim().toLowerCase();
    return list.filter((c) => {
      if (!showHidden && !c.isActive) return false;
      if (!q) return true;
      const label = (c.translations?.en?.name ?? c.name).toLowerCase();
      return label.includes(q) || c.name.toLowerCase().includes(q);
    });
  }, [data, query, showHidden]);

  useEffect(() => {
    if (!sorted.length) { setSelectedId(null); return; }
    if (!selectedId || !sorted.some((c) => c.id === selectedId)) setSelectedId(sorted[0].id);
  }, [sorted, selectedId]);

  const selected = data?.find((c) => c.id === selectedId) ?? null;

  if (loading && !data) return <Loading />;
  if (error && !data) return <Failed message={error} retry={reload} />;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Service catalogue</h1>
        <div className="row-actions">
          <button className={`btn btn-sm ${mainTab === 'categories' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMainTab('categories')}>Categories</button>
          <button className={`btn btn-sm ${mainTab === 'prices' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMainTab('prices')} disabled={!data?.length}>Price ranges</button>
        </div>
      </div>

      {mainTab === 'prices' && data?.length ? <PriceBands cats={data} /> : null}

      {mainTab === 'categories' ? (
        !data?.length && !adding ? (
          <div className="state-box">
            <p>The catalogue is empty. Run the catalogue seed (pnpm --filter @trova/api db:seed:catalog).</p>
            {can('catalog.edit') ? <button className="btn btn-primary" onClick={() => setAdding(true)}>Add a category</button> : null}
          </div>
        ) : (
          <div className="catalog-shell card glass-panel">
            <aside className="catalog-list" aria-label="Categories">
              <div className="catalog-list-toolbar">
                <input className="reason-input" placeholder="Search categories" aria-label="Search categories" value={query} onChange={(e) => setQuery(e.target.value)} />
                <label className="text-muted catalog-filter">
                  <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> show hidden
                </label>
                {can('catalog.edit') ? (
                  <button className="btn btn-sm btn-primary" onClick={() => setAdding(true)} disabled={adding}>Add</button>
                ) : null}
              </div>
              {adding ? (
                <NewCategory
                  onCancel={() => setAdding(false)}
                  onSaved={async (id) => {
                    setAdding(false);
                    await reload();
                    if (id) setSelectedId(id);
                  }}
                />
              ) : null}
              <ul className="catalog-nav">
                {sorted.map((c) => {
                  const label = c.translations?.en?.name ?? c.name;
                  const active = c.id === selectedId;
                  return (
                    <li key={c.id}>
                      <button type="button" className={`catalog-nav-item ${active ? 'is-active' : ''} ${c.isActive ? '' : 'is-hidden'}`} onClick={() => setSelectedId(c.id)}>
                        <span className="catalog-nav-title">{label}</span>
                        <span className="catalog-nav-meta">
                          {c.services.length} svc · {c.issues.length} problems
                          {!c.isActive ? ' · hidden' : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {!sorted.length ? <li className="text-muted" style={{ padding: '12px 14px' }}>No categories match.</li> : null}
              </ul>
            </aside>
            <section className="catalog-panel">
              {selected ? <CategoryDetail key={selected.id} c={selected} onSaved={reload} /> : <div className="state-box">Pick a category.</div>}
            </section>
          </div>
        )
      ) : null}
    </div>
  );
}
