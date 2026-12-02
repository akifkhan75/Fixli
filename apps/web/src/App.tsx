import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ShieldCheck, Siren, Banknote, Zap, Wrench, Camera, MessageSquare, Star, MapPin, Clock, Users, FileCheck, HandCoins, Layers, ChevronDown, Menu, X, Smartphone, CheckCircle2, BadgeCheck, Wallet } from 'lucide-react'
import { CATEGORIES, FAQ } from './content'
import { CustomerHome, Earnings, Offers, Phone, ProjectStages, Sos, Tracking, WorkerToday } from './screens'
import './brand.css'

// Everything on this site describes what the app does today. The store buttons appear only when the
// store links are set at build time (doc 25 O14); until then the site says "coming soon" instead of
// linking nowhere. Pages use #/ addresses, so any static host works without rewrite rules.
// App screens are illustrations drawn from the app's real colours and layout, with sample data.
const APP_STORE = import.meta.env.VITE_APP_STORE_URL as string | undefined
const PLAY_STORE = import.meta.env.VITE_PLAY_STORE_URL as string | undefined
const isUrl = (u?: string): u is string => !!u && /^https:\/\//.test(u)

const PAGES = [
  { path: '/services', label: 'Services' },
  { path: '/how-it-works', label: 'How it works' },
  { path: '/projects', label: 'Projects' },
  { path: '/professionals', label: 'For professionals' },
  { path: '/safety', label: 'Safety' },
  { path: '/help', label: 'Help' },
] as const

function useRoute() {
  const read = () => window.location.hash.replace(/^#/, '') || '/'
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { threshold: 0.12 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} className={`reveal ${seen ? 'in' : ''} ${className}`}>{children}</div>
}

function Stores({ dark }: { dark?: boolean }) {
  if (!isUrl(APP_STORE) && !isUrl(PLAY_STORE)) {
    return <span className={`btn btn-soon ${dark ? 'on-dark' : ''}`} role="status"><Smartphone size={18} /> Coming soon to App Store and Google Play</span>
  }
  return (
    <>
      {isUrl(APP_STORE) ? <a className={`btn ${dark ? 'btn-light' : 'btn-dark'}`} href={APP_STORE} rel="noopener">Download on the App Store</a> : null}
      {isUrl(PLAY_STORE) ? <a className={`btn ${dark ? 'btn-light' : 'btn-dark'}`} href={PLAY_STORE} rel="noopener">Get it on Google Play</a> : null}
    </>
  )
}

const Logo = ({ dark }: { dark?: boolean }) => (
  <a href="#/" className="logo" aria-label="Fixli home"><img src={dark ? '/brand/logo-dark.png' : '/brand/logo-light.png'} alt="Fixli" width="94" height="34" /></a>
)

function Header({ route }: { route: string }) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(route)
  if (seen !== route) { setSeen(route); setOpen(false) }
  return (
    <nav className="navbar" aria-label="Main">
      <div className="container nav-content">
        <Logo />
        <div className={`nav-links ${open ? 'open' : ''}`}>
          {PAGES.map((p) => <a key={p.path} href={`#${p.path}`} className={`nav-link ${route === p.path ? 'active' : ''}`}>{p.label}</a>)}
        </div>
        <div className="nav-cta"><a className="btn btn-dark btn-sm" href="#/professionals">Earn with Fixli</a></div>
        <button className="nav-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={26} /> : <Menu size={26} />}</button>
      </div>
    </nav>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div><Logo dark /><p>Get skilled help. Done right. Repairs, installation and building work in Pakistan.</p></div>
        <div><h4>Explore</h4>{PAGES.map((p) => <a key={p.path} href={`#${p.path}`}>{p.label}</a>)}<a href="#/pricing">Prices and payments</a></div>
        <div><h4>Company</h4><a href="#/contact">Contact</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href="/delete-account.html">Delete your account</a><a href="/ur/privacy.html" lang="ur">اردو</a></div>
        <div><h4>Get the app</h4><Stores dark /></div>
      </div>
      <p className="container footer-note">&copy; Fixli. Fixli connects you with skilled professionals. It is not an emergency service: in danger, call your local emergency number first.</p>
    </footer>
  )
}

function PageHead({ title, lead }: { title: string; lead: string }) {
  useEffect(() => { document.title = `${title} | Fixli` }, [title])
  return <header className="pagehead"><div className="container"><h1>{title}</h1><p>{lead}</p></div></header>
}

const Band = ({ children, tone = '' }: { children: ReactNode; tone?: '' | 'white' | 'dark' }) => <section className={`band ${tone}`}><div className="container">{children}</div></section>
const Heading = ({ kicker, title, sub, center }: { kicker?: string; title: string; sub?: string; center?: boolean }) => (
  <div className={center ? 'center' : ''}>{kicker ? <p className="kicker">{kicker}</p> : null}<h2 className="h2">{title}</h2>{sub ? <p className="sub">{sub}</p> : null}</div>
)
const Card = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <div className="card"><span className="tile-i">{icon}</span><h3>{title}</h3><p>{children}</p></div>
)
const Ticks = ({ items }: { items: string[] }) => <ul className="ticks">{items.map((t) => <li key={t}><CheckCircle2 size={20} /><span>{t}</span></li>)}</ul>
const Split = ({ flip, copy, art }: { flip?: boolean; copy: ReactNode; art: ReactNode }) => (
  <Reveal><div className={`split ${flip ? 'flip' : ''}`}><div className="copy">{copy}</div><div className="art">{art}</div></div></Reveal>
)
const Steps = ({ items }: { items: { title: string; text: string }[] }) => (
  <div className="steps3">{items.map((s) => <div className="step" key={s.title}><h3>{s.title}</h3><p>{s.text}</p></div>)}</div>
)
const Cta = ({ title, text = 'Free to ask. Nothing is charged until you agree on a price.' }: { title: string; text?: string }) => (
  <section className="cta"><div className="container"><h2>{title}</h2><p>{text}</p><div className="actions"><Stores dark /></div></div></section>
)
const Illustration = () => <p className="fine">App screens are illustrations with sample names and prices.</p>

function Home() {
  const [who, setWho] = useState<'customer' | 'pro'>('customer')
  useEffect(() => { document.title = 'Fixli | Get skilled help. Done right.' }, [])
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow"><Zap size={14} /> Repairs, installation and building work in Pakistan</p>
            <div className="seg" role="tablist" aria-label="I am a">
              <button role="tab" aria-selected={who === 'customer'} className={who === 'customer' ? 'on' : ''} onClick={() => setWho('customer')}>I need help</button>
              <button role="tab" aria-selected={who === 'pro'} className={who === 'pro' ? 'on' : ''} onClick={() => setWho('pro')}>I am a professional</button>
            </div>
            {who === 'customer' ? (
              <>
                <h1>Get skilled help. <em>Done right.</em></h1>
                <p className="lead">Say what you need, see prices from nearby professionals, then choose. From a leaking tap to wiring a new house.</p>
              </>
            ) : (
              <>
                <h1>Work near you. <em>Your price.</em></h1>
                <p className="lead">Get requests for the work you do, set your own price and keep your own schedule. Get checked once, then start taking jobs.</p>
              </>
            )}
            <div className="actions"><Stores />{who === 'pro' ? <a className="btn btn-ghost" href="#/professionals">How it works for professionals</a> : <a className="btn btn-ghost" href="#/how-it-works">See how it works</a>}</div>
            <div className="trust"><span><CheckCircle2 size={17} /> ID-checked professionals</span><span><CheckCircle2 size={17} /> Prices before you agree</span><span><CheckCircle2 size={17} /> SOS for emergencies</span></div>
          </div>
          <div className="hero-art">
            {who === 'customer' ? <><Phone label="Fixli app: choose a service" ><CustomerHome /></Phone><Phone label="Fixli app: compare prices"><Offers /></Phone></> : <><Phone label="Fixli app: earnings"><Earnings /></Phone><Phone label="Fixli app: a new request"><WorkerToday /></Phone></>}
            <div className="float a"><span className="ico g"><BadgeCheck size={18} /></span><div><b>ID verified</b><small>Checked by our team</small></div></div>
            <div className="float b"><span className="ico"><Clock size={18} /></span><div><b>On the way</b><small>12 min away</small></div></div>
          </div>
        </div>
      </section>

      <Band tone="white">
        <Reveal>
          <Heading kicker="Services" title="Every kind of home and building job" sub="Over twenty kinds of work, from a quick fix to a full build." />
          <div className="cats">{CATEGORIES.filter((c) => c.name !== 'Photo or voice, not forms').slice(0, 12).map((c) => <a key={c.name} href="#/services" className="cat"><span className="tile-i"><c.icon size={22} /></span><b>{c.name}</b><small>{c.examples}</small></a>)}</div>
          <p className="note"><a href="#/services">See all services →</a></p>
        </Reveal>
      </Band>

      <Band>
        <Reveal><Heading center kicker="How it works" title="From problem to done in three steps" sub="No phone calls, no chasing, no guessing the price." /></Reveal>
        <Reveal><Steps items={[
          { title: 'Say what you need', text: 'Choose the problem, add a photo or a voice note, and pick when. For bigger work, post a project.' },
          { title: 'Compare prices', text: 'Nearby professionals send their price and how soon they can come. Nothing is charged until you agree.' },
          { title: 'Get it done, then pay', text: 'Chat in the app while the work happens. For a repair, pay the agreed price in cash and confirm it in the app.' },
        ]} /></Reveal>
      </Band>

      <Band tone="white">
        <Split copy={<><Heading kicker="Compare" title="See the price before you decide" sub="Professionals near you send their price and how soon they can come. You see their rating, reviews and number of jobs, then pick who you like." /><Ticks items={['Prices from several professionals', 'Ratings from people who really booked them', 'Nothing charged until you choose']} /></>} art={<Phone label="Fixli app: compare prices from professionals"><Offers /></Phone>} />
      </Band>

      <Band>
        <Split flip copy={<><Heading kicker="Follow" title="Know when they arrive" sub="See the professional on the way, chat in the app and share a photo if it helps. Chat, photos and the timeline stay in the app, so there is always a record." /><Ticks items={['Live status from agreed to finished', 'Chat and calls inside the app', 'A record if anything goes wrong']} /></>} art={<Phone label="Fixli app: job tracking"><Tracking /></Phone>} />
      </Band>

      <Band tone="white">
        <Split copy={<><Heading kicker="Projects" title="Big jobs, paid stage by stage" sub="Post a renovation or build, compare quotes from professionals and companies, then pay one stage at a time as each is approved." /><Ticks items={['Stages and amounts agreed before work starts', 'Photos for every stage', 'Approve, or ask for changes. Auto-approved after 7 days']} /><div className="actions" style={{ marginTop: 28 }}><a className="btn btn-primary" href="#/projects">How projects work</a></div></>} art={<Phone label="Fixli app: project stages"><ProjectStages /></Phone>} />
      </Band>

      <Band tone="dark">
        <Split flip copy={<><Heading kicker="For professionals" title="The best way to find your next job" sub="Go online, get requests near you, send your own price. Keep your own schedule and see your earnings at a glance." /><Ticks items={['You set the price, the customer sees it first', 'Verified badge once your documents are approved', 'Commission shown before you accept a job']} /><div className="actions" style={{ marginTop: 28 }}><a className="btn btn-light" href="#/professionals">Start earning</a></div></>} art={<div className="hero-art" style={{ height: 600, width: 440 }}><Phone label="Fixli app: a new request"><WorkerToday /></Phone><Phone label="Fixli app: earnings"><Earnings /></Phone></div>} />
      </Band>

      <Band tone="white">
        <Reveal><Heading center kicker="Safety" title="Built for trust at your door" sub="Letting someone into your home takes trust. Here is what we do about it." /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<ShieldCheck size={22} />} title="ID and selfie checked">Our team reviews each professional's ID and a selfie before they can receive jobs.</Card>
          <Card icon={<Star size={22} />} title="Real reviews only">Only people who actually booked a professional can review them.</Card>
          <Card icon={<Siren size={22} />} title="SOS in one tap">Local emergency numbers, and for urgent home problems the nearest professional is alerted first.</Card>
        </div></Reveal>
        <Reveal><div className="split" style={{ marginTop: 72 }}><div className="art"><Phone label="Fixli app: SOS"><Sos /></Phone></div><div className="copy"><Heading kicker="Emergencies" title="Help when it cannot wait" sub="For a gas or water leak, one tap alerts the nearest qualified professional first. Always call emergency services yourself if anyone is in danger." /><div className="actions" style={{ marginTop: 28 }}><a className="btn btn-ghost" href="#/safety">All about safety</a></div></div></div></Reveal>
        <Illustration />
      </Band>

      <Cta title="Get skilled help. Done right." />
    </>
  )
}

function Services() {
  return (
    <>
      <PageHead title="Services" lead="Every kind of home and building job, in one app. Examples of what you can ask for:" />
      <Band tone="white"><div className="cards3" style={{ marginTop: 0 }}>{CATEGORIES.filter((c) => c.name !== 'Photo or voice, not forms').map((c) => <Card key={c.name} icon={<c.icon size={22} />} title={c.name}>{c.examples}</Card>)}</div>
        <p className="note">Not sure what to choose? Describe the problem with a photo, a voice note or a few words and the app suggests the right service.</p></Band>
      <Cta title="Ask for a price in minutes" />
    </>
  )
}

function HowItWorks() {
  return (
    <>
      <PageHead title="How it works" lead="For customers: from the problem to a finished job." />
      <Band tone="white"><Split copy={<><Heading title="A repair or visit" /><Ticks items={['Pick the service and the problem, add a photo or a voice note, set your address and when. Some services ask a few short questions so professionals arrive prepared.', 'Nearby professionals send a price and how soon they can come, with rating and reviews.', 'Choose one. You can save favourites and ask for them again.', 'See them on the way, chat in the app and share a photo. Both of you confirm when work starts and finishes.', 'Pay the agreed price to the professional in cash and confirm it in the app. Then leave a review.']} /></>} art={<Phone label="Fixli app: job tracking"><Tracking /></Phone>} /><Illustration /></Band>
      <Band>
        <Reveal><Heading kicker="If something goes wrong" title="We help you sort it out" /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<Clock size={22} />} title="Late or no-show">If the professional does not come, tell us and we help you find someone else.</Card>
          <Card icon={<MessageSquare size={22} />} title="Raise a problem">Open a dispute in the app. Our team reads the chat, looks at the photos and the timeline from both sides and decides. You can appeal once.</Card>
          <Card icon={<Star size={22} />} title="Honest reviews">Only people who actually booked a professional can review them.</Card>
        </div></Reveal>
      </Band>
      <Cta title="Try it when the app launches" />
    </>
  )
}

function Projects() {
  return (
    <>
      <PageHead title="Projects" lead="For bigger work: renovation, building, fit-out. Compare quotes and pay stage by stage." />
      <Band tone="white"><Split copy={<><Heading title="From a plan to a finished build" /><Ticks items={['Post your project: describe the work, add photos or a voice note and your location.', 'Professionals and companies send a price, the stages they propose and how long it takes. You can invite people you trust.', 'Compare, chat, then award it. The stages and amounts are written down.', 'When a stage is done the professional uploads photos. You approve it or ask for changes. No response in seven days and it is approved automatically.', 'Pay each stage directly to the professional after you approve it, or, where card payments are on, by card before the stage starts. Fixli holds a card payment and releases it when you approve.']} /></>} art={<Phone label="Fixli app: project stages"><ProjectStages /></Phone>} /><Illustration /></Band>
      <Band>
        <Reveal><Heading kicker="Protection" title="Built in, not bolted on" /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<FileCheck size={22} />} title="A written scope">Stages, amounts and what is included are agreed in the app before work starts.</Card>
          <Card icon={<HandCoins size={22} />} title="Pay for progress">You pay for one stage at a time, not the whole project at once.</Card>
          <Card icon={<ShieldCheck size={22} />} title="If a stage is disputed">Raise it in the app. Our team looks at the photos, messages and timeline and decides; a card payment that is held can be refunded.</Card>
        </div></Reveal>
      </Band>
      <Cta title="Post your first project" />
    </>
  )
}

function Professionals() {
  return (
    <>
      <PageHead title="For professionals" lead="Get requests near you, set your own price and keep your own schedule." />
      <Band tone="dark"><Split copy={<><Heading kicker="Why Fixli" title="More work, on your terms" sub="Go online when you want work, offline when you do not." /><Ticks items={['Receive requests for the services and area you choose', 'Send your own price and how soon you can come', 'Ratings and a verified badge build your reputation', 'Quote on projects with stage-by-stage payments']} /></>} art={<div className="hero-art" style={{ height: 600, width: 440 }}><Phone label="Fixli app: a new request"><WorkerToday /></Phone><Phone label="Fixli app: earnings"><Earnings /></Phone></div>} /><Illustration /></Band>
      <Band tone="white">
        <Reveal><Heading center kicker="Benefits" title="Built for people who do the work" /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<MapPin size={22} />} title="Work near you">Requests for your services and area, nothing else.</Card>
          <Card icon={<Banknote size={22} />} title="You set your price">The customer sees it before they choose you.</Card>
          <Card icon={<Star size={22} />} title="Build a reputation">Reviews from real customers and a verified badge.</Card>
          <Card icon={<Users size={22} />} title="Companies welcome">Small teams and businesses can quote on projects too.</Card>
          <Card icon={<Layers size={22} />} title="Bigger jobs">Each stage is agreed before you start.</Card>
          <Card icon={<Siren size={22} />} title="Emergency work">Urgent home problems alert the nearest qualified professional first.</Card>
        </div></Reveal>
      </Band>
      <Band>
        <Reveal><Heading center kicker="Get started" title="Four steps to your first job" /></Reveal>
        <Reveal><div className="steps3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
          {[['Sign up', 'Download the app and choose the professional account.'], ['Add your services and area', 'Pick what you do and where. Add photos of past work.'], ['Upload your documents', 'Your ID and a selfie. Some services also need a licence or insurance.'], ['Get approved', 'Our team reviews them. Then you can receive requests and send prices.']].map(([t, x]) => <div className="step" key={t}><h3>{t}</h3><p>{x}</p></div>)}
        </div></Reveal>
        <p className="note">Fixli charges a small commission on each completed job. You see it in the app before you accept the job.</p>
      </Band>
      <Cta title="Start earning with Fixli" text="Get checked once, then take jobs on your own schedule." />
    </>
  )
}

function Safety() {
  return (
    <>
      <PageHead title="Safety and trust" lead="Letting someone into your home takes trust. Here is what we do about it." />
      <Band tone="white"><div className="cards3" style={{ marginTop: 0 }}>
        <Card icon={<ShieldCheck size={22} />} title="ID and selfie reviewed">Our team checks each professional's ID and a selfie before they can receive jobs. Documents are checked again when they expire.</Card>
        <Card icon={<FileCheck size={22} />} title="Licences where needed">Work such as electrical or gas can require a licence or insurance to be checked first.</Card>
        <Card icon={<Siren size={22} />} title="SOS button">Shows local emergency numbers and, for urgent home problems, alerts the nearest professional first. Always call emergency services if anyone is in danger.</Card>
        <Card icon={<Users size={22} />} title="Trusted contacts">Add people you trust to your account for safety situations.</Card>
        <Card icon={<Star size={22} />} title="Real reviews">Only people who booked a professional can review them.</Card>
        <Card icon={<MessageSquare size={22} />} title="A record of everything">Chat, photos and the timeline stay in the app. Sharing phone numbers in chat is flagged.</Card>
      </div></Band>
      <Band><Split copy={<><Heading kicker="Report" title="Tell us, any time" sub="You can report a person or a job from inside the app. Our team reviews safety reports, can suspend an account, and keeps a record of every decision." /><p className="note">Your data: we collect only what the app needs and you can delete your account in the app. Read the <a href="/privacy.html">Privacy Policy</a>.</p></>} art={<Phone label="Fixli app: SOS"><Sos /></Phone>} /><Illustration /></Band>
      <Cta title="Get the app" />
    </>
  )
}

function Pricing() {
  return (
    <>
      <PageHead title="Prices and payments" lead="Simple and clear. You see the price before you agree to anything." />
      <Band tone="white"><div className="cards3" style={{ marginTop: 0 }}>
        <Card icon={<Banknote size={22} />} title="Asking is free">Ask for prices and compare them at no cost. Nothing is charged until you agree.</Card>
        <Card icon={<Wrench size={22} />} title="Repairs: pay in cash">Pay the agreed price to the professional and confirm it in the app. There are no card payments for repairs.</Card>
        <Card icon={<Layers size={22} />} title="Projects: stage by stage">Pay each stage directly after you approve it, or, where card payments are on, by card before the stage starts, released to the professional when you approve it.</Card>
        <Card icon={<Wallet size={22} />} title="Fees">Professionals set their own prices. Fixli charges the professional a small commission on completed jobs, shown to them before they accept.</Card>
      </div>
        <p className="note">Prices depend on the work and the professional, so this site does not quote them. You always see the price in the app first.</p></Band>
      <Cta title="See prices near you" />
    </>
  )
}

function Help() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <>
      <PageHead title="Help" lead="Answers to the questions people ask most." />
      <Band tone="white">
        <div className="faq" style={{ marginTop: 0 }}>{FAQ.map((f, i) => (
          <div key={f.q} className="faq-item">
            <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{f.q}<ChevronDown size={20} className={open === i ? 'chev-open' : ''} /></button>
            {open === i ? <p>{f.a}</p> : null}
          </div>
        ))}</div>
        <p className="note center" style={{ marginInline: 'auto' }}>Still stuck? <a href="#/contact">Contact us</a>.</p>
      </Band>
    </>
  )
}

function Contact() {
  return (
    <>
      <PageHead title="Contact" lead="We are here to help." />
      <Band tone="white"><div className="cards3" style={{ marginTop: 0 }}>
        <Card icon={<MessageSquare size={22} />} title="Help with a job">Open the job in the app and use Help. We can see the chat and timeline, which is the fastest way to sort a problem out.</Card>
        <Card icon={<ShieldCheck size={22} />} title="Privacy and your data">Write to <a href="mailto:privacy@fixli.pk">privacy@fixli.pk</a> for access, correction or deletion, including if you cannot open the app.</Card>
        <Card icon={<Camera size={22} />} title="Legal">Read the <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy Policy</a>, or see how to <a href="/delete-account.html">delete your account</a>.</Card>
      </div></Band>
    </>
  )
}

const ROUTES: Record<string, () => ReactNode> = {
  '/': Home, '/services': Services, '/how-it-works': HowItWorks, '/projects': Projects,
  '/professionals': Professionals, '/safety': Safety, '/pricing': Pricing, '/help': Help, '/contact': Contact,
}

export default function App() {
  const route = useRoute()
  const Page = ROUTES[route] ?? Home
  return (
    <>
      <Header route={route} />
      <main><Page /></main>
      <Footer />
    </>
  )
}
