import { useState } from 'react';
import { adminCatalog, listAreas, listCountries, saveArea, type ServiceArea } from '../api';
import { useDialog } from '../dialog';
import { useLoad } from '../hooks';
import { useStaff } from '../staff';
import { errText, Failed, Loading, Section } from '../ui';
import './Pages.css';

const MAP_URL = (import.meta.env.VITE_MAP_URL as string | undefined) || 'https://www.google.com/maps?q={lat},{lng}';
const mapLink = (lat: number, lng: number) => MAP_URL.replace('{lat}', String(lat)).replace('{lng}', String(lng));

function Form({ area, categories, countries, onDone }: { area?: ServiceArea; categories: { id: string; name: string }[]; countries: { code: string; name: string }[]; onDone: () => void }) {
  const dialog = useDialog();
  const [f, setF] = useState({ countryCode: area?.countryCode ?? countries[0]?.code ?? 'PK', name: area?.name ?? '', city: area?.city ?? '', latitude: area ? String(area.latitude) : '', longitude: area ? String(area.longitude) : '', radiusKm: area ? String(area.radiusKm) : '25' });
  const [ids, setIds] = useState<string[]>(area?.categoryIds ?? []);
  const [active, setActive] = useState(area?.isActive ?? true);
  const [msg, setMsg] = useState<string | undefined>();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(f.latitude); const lng = Number(f.longitude); const radius = Number(f.radiusKm);
    if (f.name.trim().length < 2 || f.city.trim().length < 2) return setMsg('Give a name and a city.');
    if (!f.latitude || !f.longitude || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return setMsg('Enter the centre as two numbers (copy them from a map).');
    if (!Number.isInteger(radius) || radius < 1 || radius > 500) return setMsg('The radius is 1 to 500 km.');
    if (!area && active && !(await dialog.confirm({ title: 'Add this area?', body: `Once ${f.countryCode} has any active area, requests outside all areas are refused (emergencies excepted).`, confirmLabel: 'Add area' }))) return;
    try { await saveArea(area?.id, { countryCode: f.countryCode, name: f.name.trim(), city: f.city.trim(), latitude: lat, longitude: lng, radiusKm: radius, categoryIds: ids, isActive: active }); setMsg('Saved'); onDone(); }
    catch (x) { setMsg(errText(x)); }
  };
  const field = (k: keyof typeof f, label: string, width = 150) => <input className="reason-input" style={{ width }} placeholder={label} aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />;
  return (
    <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row-actions">
        <select value={f.countryCode} onChange={(e) => setF({ ...f, countryCode: e.target.value })} aria-label="Country">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
        {field('name', 'Area name', 200)}{field('city', 'City')}{field('latitude', 'Latitude', 120)}{field('longitude', 'Longitude', 120)}{field('radiusKm', 'Radius (km)', 110)}
        <label className="text-muted"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> active</label>
      </div>
      <details><summary className="text-muted">Services here: {ids.length ? `${ids.length} chosen` : 'all'}</summary>
        <div className="row-actions">{categories.map((c) => <label key={c.id} className="text-muted"><input type="checkbox" checked={ids.includes(c.id)} onChange={(e) => setIds(e.target.checked ? [...ids, c.id] : ids.filter((x) => x !== c.id))} /> {c.name}</label>)}</div>
      </details>
      <div className="row-actions" style={{ alignItems: 'center' }}>
        <button className="btn btn-sm btn-primary">{area ? 'Save area' : 'Add area'}</button>
        {f.latitude && f.longitude ? <a href={mapLink(Number(f.latitude), Number(f.longitude))} target="_blank" rel="noreferrer">See the centre on a map</a> : null}
        {msg ? <span className="text-muted" role="status">{msg}</span> : null}
      </div>
    </form>
  );
}

export default function ServiceAreas() {
  const { can } = useStaff();
  const areas = useLoad(listAreas);
  const countries = useLoad(listCountries);
  const catalog = useLoad(async () => (can('catalog.read') ? adminCatalog() : []));
  const [editing, setEditing] = useState<ServiceArea | null>(null);
  if ((areas.loading && !areas.data) || (countries.loading && !countries.data)) return <Loading />;
  if (!areas.data || !countries.data) return <Failed message={areas.error ?? countries.error ?? 'Could not load.'} retry={() => { void areas.reload(); void countries.reload(); }} />;
  const open = countries.data.filter((c) => c.enabled);
  const done = () => { setEditing(null); void areas.reload(); };
  return (
    <div className="page-container">
      <div className="page-header"><h1 className="page-title">Service areas</h1></div>
      <p className="text-muted">A country with no active area is open everywhere. With one or more, new requests and projects must be inside one of them; emergencies are always accepted.</p>
      {can('config.edit') ? (
        <Section title={editing ? `Edit ${editing.name}` : 'Add an area'} actions={editing ? <button className="btn btn-sm btn-ghost" onClick={() => setEditing(null)}>Cancel</button> : null}>
          <Form key={editing?.id ?? `new-${areas.data.length}`} area={editing ?? undefined} categories={catalog.data ?? []} countries={open} onDone={done} />
        </Section>
      ) : null}
      <div className="card glass-panel">
        <table className="data-table">
          <thead><tr><th>Area</th><th>City</th><th>Radius</th><th>Services</th><th>Active</th><th /></tr></thead>
          <tbody>{!areas.data.length ? <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32 }}>No areas: Trova is open everywhere.</td></tr> : areas.data.map((a) => (
            <tr key={a.id}><td>{a.name}<div className="text-muted">{a.countryCode}</div></td><td>{a.city}</td><td>{a.radiusKm} km</td><td>{a.categoryIds.length || 'all'}</td><td>{a.isActive ? 'Yes' : 'No'}</td>
              <td>{can('config.edit') ? <button className="btn btn-sm btn-ghost" onClick={() => setEditing(a)}>Edit</button> : null}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
