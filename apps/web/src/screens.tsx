import type { ReactNode } from 'react'
import { Zap, Droplets, Wind, Flame, Hammer, Sparkles, Lock, Plug, Search, MapPin, Star, BadgeCheck, MessageCircle, Siren, Check, ChevronRight, Wifi, BatteryFull, SignalHigh, Home, ClipboardList, Wallet, User, Power } from 'lucide-react'

// Illustrations of the Trova app, drawn from its real colours, type and screens (apps/mobile/src/theme).
// Names, prices and places are sample data.

export function Phone({ children, tilt, label }: { children: ReactNode; tilt?: 'left' | 'right'; label: string }) {
  return (
    <div className={`phone ${tilt ?? ''}`} role="img" aria-label={label}>
      <div className="phone-notch" />
      <div className="phone-screen" aria-hidden="true">
        <div className="statusbar"><span>9:41</span><span className="sb-icons"><SignalHigh size={13} /><Wifi size={13} /><BatteryFull size={15} /></span></div>
        {children}
      </div>
    </div>
  )
}

type TabIcon = typeof Home
const Tabs = ({ items, active }: { items: [TabIcon, string][]; active: number }) => (
  <div className="tabbar">{items.map(([Icon, name], i) => <span key={name} className={i === active ? 'on' : ''}><Icon size={18} />{name}</span>)}</div>
)

const customerTabs: [TabIcon, string][] = [[Home, 'Home'], [ClipboardList, 'Jobs'], [MessageCircle, 'Chat'], [User, 'Profile']]
const workerTabs: [TabIcon, string][] = [[Home, 'Today'], [ClipboardList, 'Jobs'], [Wallet, 'Earnings'], [User, 'Account']]

export function CustomerHome() {
  const tiles: [ReactNode, string][] = [[<Zap size={22} />, 'Electrical'], [<Droplets size={22} />, 'Plumbing'], [<Wind size={22} />, 'AC'], [<Flame size={22} />, 'Gas'], [<Plug size={22} />, 'Appliances'], [<Hammer size={22} />, 'Carpentry'], [<Sparkles size={22} />, 'Cleaning'], [<Lock size={22} />, 'Locksmith']]
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">Good evening</p>
        <h4 className="app-h">What needs fixing?</h4>
        <div className="app-search"><Search size={16} /> Describe the problem</div>
        <div className="tile-grid">{tiles.map(([i, n]) => <div key={n} className="tile"><span className="tile-i">{i}</span>{n}</div>)}</div>
        <div className="app-banner"><Siren size={18} /><div><b>Emergency?</b><small>Gas or water leak: alert the nearest professional</small></div><ChevronRight size={16} /></div>
      </div>
      <Tabs items={customerTabs} active={0} />
    </div>
  )
}

export function Offers() {
  const pros = [['Usman A.', '4.9', '186 jobs', 'Rs 2,500', '25 min', true], ['Bilal R.', '4.8', '92 jobs', 'Rs 2,200', '40 min', true], ['Hamza S.', '4.7', '58 jobs', 'Rs 2,800', 'Today 4 pm', false]] as const
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">AC not cooling · Gulshan</p>
        <h4 className="app-h">3 prices for you</h4>
        {pros.map(([n, r, j, p, e, v], i) => (
          <div key={n} className={`offer ${i === 0 ? 'best' : ''}`}>
            <div className="avatar">{n[0]}</div>
            <div className="offer-main"><b>{n} {v ? <BadgeCheck size={14} className="verified" /> : null}</b><small><Star size={11} className="star" /> {r} · {j}</small><small><MapPin size={11} /> {e}</small></div>
            <div className="offer-price"><b>{p}</b><span className="btn-mini">Choose</span></div>
          </div>
        ))}
        <p className="app-foot">Nothing is charged until you choose.</p>
      </div>
      <Tabs items={customerTabs} active={1} />
    </div>
  )
}

export function Tracking() {
  return (
    <div className="app">
      <div className="map">
        <svg viewBox="0 0 280 230" preserveAspectRatio="none"><path d="M30 200 C 70 150, 90 170, 130 110 S 210 70, 240 30" /></svg>
        <span className="pin pro"><Wrench /></span><span className="pin me"><MapPin size={16} /></span>
      </div>
      <div className="sheet">
        <div className="status-row"><b>On the way</b><span className="eta">12 min</span></div>
        <div className="offer plain"><div className="avatar">U</div><div className="offer-main"><b>Usman A. <BadgeCheck size={14} className="verified" /></b><small>AC repair · Rs 2,500 agreed</small></div><span className="round"><Phone2 /></span><span className="round"><MessageCircle size={16} /></span></div>
        <ol className="timeline"><li className="done"><Check size={12} />Price agreed</li><li className="done"><Check size={12} />Professional on the way</li><li>Work starts</li><li>Pay and review</li></ol>
      </div>
    </div>
  )
}
const Phone2 = () => <Phone2Icon />
const Phone2Icon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" /></svg>
const Wrench = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.7 6.3a4 4 0 0 0 5 5L22 9.1a6 6 0 0 1-8.4 7.6L6 22.3a2.1 2.1 0 0 1-3-3l7.6-7.6A6 6 0 0 1 17.2 2.2Z" /></svg>

export function ProjectStages() {
  const stages: [string, string, 'done' | 'now' | 'next'][] = [['Demolition and prep', 'Rs 60,000', 'done'], ['Tiling and plaster', 'Rs 120,000', 'now'], ['Electrical and plumbing', 'Rs 90,000', 'next'], ['Paint and finishing', 'Rs 80,000', 'next']]
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">Kitchen renovation</p>
        <h4 className="app-h">Stage 2 of 4</h4>
        <div className="progress"><span style={{ width: '38%' }} /></div>
        {stages.map(([n, p, s]) => (
          <div key={n} className={`stage ${s}`}><span className="dot">{s === 'done' ? <Check size={12} /> : null}</span><div><b>{n}</b><small>{s === 'done' ? 'Approved' : s === 'now' ? 'Photos uploaded · waiting for you' : 'Next'}</small></div><span className="amt">{p}</span></div>
        ))}
        <div className="btn-wide">Approve this stage</div>
        <p className="app-foot">Auto-approved in 7 days if you do not respond.</p>
      </div>
      <Tabs items={customerTabs} active={1} />
    </div>
  )
}

export function WorkerToday() {
  return (
    <div className="app">
      <div className="app-pad">
        <div className="online"><div><b>You are online</b><small>Requests near Gulshan</small></div><span className="toggle on"><Power size={14} /></span></div>
        <h4 className="app-h">New request</h4>
        <div className="req">
          <div className="req-top"><span className="tile-i"><Wind size={18} /></span><div><b>AC not cooling</b><small>Today · 2.4 km away</small></div></div>
          <p>Split AC, 1.5 ton. Starts but blows warm air. Photo attached.</p>
          <div className="req-meta"><span>Commission shown before you accept</span></div>
          <div className="req-actions"><span className="btn-wide ghost">Decline</span><span className="btn-wide">Send price</span></div>
        </div>
        <div className="req dim"><div className="req-top"><span className="tile-i"><Zap size={18} /></span><div><b>Fan not working</b><small>Tomorrow · 4.1 km</small></div></div></div>
      </div>
      <Tabs items={workerTabs} active={0} />
    </div>
  )
}

export function Earnings() {
  const bars = [38, 62, 45, 80, 55, 92, 70]
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">This week</p>
        <h4 className="app-big">Rs 41,200</h4>
        <small className="app-up">12 jobs completed</small>
        <div className="bars">{bars.map((b, i) => <span key={i} style={{ height: `${b}%` }} className={i === 5 ? 'hot' : ''} />)}</div>
        <div className="bars-x">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
        <div className="row"><span>Jobs paid in cash</span><b>Rs 46,800</b></div>
        <div className="row"><span>Trova commission</span><b>- Rs 5,600</b></div>
        <div className="row total"><span>You keep</span><b>Rs 41,200</b></div>
      </div>
      <Tabs items={workerTabs} active={2} />
    </div>
  )
}

export function Sos() {
  return (
    <div className="app sos">
      <div className="app-pad center">
        <h4 className="app-h">Get help</h4>
        <p className="app-hi">If anyone is in danger, call for help now</p>
        <div className="sos-btn"><Siren size={40} /><b>SOS</b></div>
        <div className="num"><Phone2 /> Police <b>15</b></div>
        <div className="num"><Phone2 /> Ambulance <b>1122</b></div>
        <div className="num"><Phone2 /> Fire <b>16</b></div>
        <div className="app-banner soft"><Flame size={18} /><div><b>Gas or water leak</b><small>Alert the nearest professional</small></div></div>
      </div>
    </div>
  )
}

export function RequestJob() {
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">New request</p>
        <h4 className="app-h">AC not cooling</h4>
        <div className="req">
          <div className="req-top"><span className="tile-i"><Wind size={18} /></span><div><b>AC and cooling</b><small>Gulshan-e-Iqbal · Today</small></div></div>
          <p>Split AC, 1.5 ton. Starts but blows warm air. Outdoor unit photo attached.</p>
          <div className="photo-strip"><span /><span /><span /></div>
          <div className="req-meta"><span>Voice note · 0:12</span><span>2 short answers filled</span></div>
        </div>
        <div className="btn-wide">Ask for prices</div>
        <p className="app-foot">Nearby professionals see this and send their price.</p>
      </div>
      <Tabs items={customerTabs} active={1} />
    </div>
  )
}

export function ChatThread() {
  return (
    <div className="app">
      <div className="app-pad chat-screen">
        <p className="app-hi">Usman A. · AC repair</p>
        <h4 className="app-h">Chat</h4>
        <div className="bubble them">I am 10 minutes away. Is parking available on your street?</div>
        <div className="bubble me">Yes, gate 3. Outdoor unit is on the balcony.</div>
        <div className="bubble them">Got it — bringing a gas gauge and spare capacitor.</div>
        <div className="bubble me photo">Photo shared</div>
        <p className="app-foot">Messages stay in the app as a record.</p>
      </div>
      <Tabs items={customerTabs} active={2} />
    </div>
  )
}

export function VerifyDocs() {
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">Your documents</p>
        <h4 className="app-h">Get verified</h4>
        <div className="stage done"><span className="dot"><Check size={12} /></span><div><b>National ID</b><small>Approved</small></div><BadgeCheck size={16} className="verified" /></div>
        <div className="stage done"><span className="dot"><Check size={12} /></span><div><b>Selfie match</b><small>Approved</small></div><BadgeCheck size={16} className="verified" /></div>
        <div className="stage now"><span className="dot" /><div><b>Trade licence</b><small>Needed for electrical jobs · under review</small></div></div>
        <div className="stage next"><span className="dot" /><div><b>Insurance</b><small>Optional for some services</small></div></div>
        <p className="app-foot">Our team reviews these before you receive jobs.</p>
      </div>
      <Tabs items={workerTabs} active={3} />
    </div>
  )
}

export function ProjectQuotes() {
  const rows = [
    ['BuildRight Co.', 'Rs 350,000', '4 stages · 18 days', true],
    ['Karim M.', 'Rs 328,000', '4 stages · 21 days', true],
    ['Studio North', 'Rs 372,000', '5 stages · 16 days', false],
  ] as const
  return (
    <div className="app">
      <div className="app-pad">
        <p className="app-hi">Kitchen renovation</p>
        <h4 className="app-h">3 quotes</h4>
        {rows.map(([n, p, meta, v], i) => (
          <div key={n} className={`offer ${i === 1 ? 'best' : ''}`}>
            <div className="avatar">{n[0]}</div>
            <div className="offer-main"><b>{n} {v ? <BadgeCheck size={14} className="verified" /> : null}</b><small>{meta}</small></div>
            <div className="offer-price"><b>{p}</b><span className="btn-mini">Open</span></div>
          </div>
        ))}
        <p className="app-foot">Compare stages before you award.</p>
      </div>
      <Tabs items={customerTabs} active={1} />
    </div>
  )
}
