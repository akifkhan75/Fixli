import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ShieldCheck, Siren, Banknote, Zap, Wrench, Camera, MessageSquare, Star, MapPin, Clock, Users, FileCheck, HandCoins, Layers, ChevronDown, Menu, X, Smartphone, CheckCircle2 } from 'lucide-react'
import { CATEGORIES, FAQ } from './content'
import './index.css'
import './site.css'

// Everything on this site describes what the app does today. The store buttons appear only when the
// store links are set at build time (doc 25 O14); until then the site says "coming soon" instead of
// linking nowhere. Pages use #/ addresses, so any static host works without rewrite rules.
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

function Stores({ light }: { light?: boolean }) {
  if (!isUrl(APP_STORE) && !isUrl(PLAY_STORE)) {
    return <span className={`btn ${light ? 'btn-light' : 'btn-outline'}`} role="status"><Smartphone size={18} /> Coming soon to the App Store and Google Play</span>
  }
  return (
    <>
      {isUrl(APP_STORE) ? <a className="btn btn-primary" href={APP_STORE} rel="noopener">Download on the App Store</a> : null}
      {isUrl(PLAY_STORE) ? <a className="btn btn-primary" href={PLAY_STORE} rel="noopener">Get it on Google Play</a> : null}
    </>
  )
}

function Header({ route }: { route: string }) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(route)
  if (seen !== route) { setSeen(route); setOpen(false) }
  return (
    <nav className="navbar" aria-label="Main">
      <div className="container nav-content">
        <a href="#/" className="nav-logo">Fixli</a>
        <button className="nav-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={24} /> : <Menu size={24} />}</button>
        <div className={`nav-links ${open ? 'open' : ''}`}>
          {PAGES.map((p) => <a key={p.path} href={`#${p.path}`} className={`nav-link ${route === p.path ? 'active' : ''}`}>{p.label}</a>)}
        </div>
      </div>
    </nav>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <a href="#/" className="nav-logo">Fixli</a>
          <p>Get skilled help. Done right.<br />Repairs, installation and building work in Pakistan.</p>
        </div>
        <div><h4>Explore</h4>{PAGES.map((p) => <a key={p.path} href={`#${p.path}`}>{p.label}</a>)}<a href="#/pricing">Prices and payments</a></div>
        <div><h4>Company</h4><a href="#/contact">Contact</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href="/delete-account.html">Delete your account</a><a href="/ur/privacy.html" lang="ur">اردو</a></div>
        <div><h4>Get the app</h4><Stores /></div>
      </div>
      <p className="container footer-note">&copy; Fixli. Emergency? Call your local emergency number first.</p>
    </footer>
  )
}

function PageHead({ title, lead }: { title: string; lead: string }) {
  useEffect(() => { document.title = `${title} | Fixli` }, [title])
  return (
    <header className="page-head"><div className="container"><h1>{title}</h1><p>{lead}</p></div></header>
  )
}

const Section = ({ title, lead, children, tint }: { title?: string; lead?: string; children: ReactNode; tint?: boolean }) => (
  <section className={`block ${tint ? 'tint' : ''}`}><div className="container">{title ? <h2 className="block-title">{title}</h2> : null}{lead ? <p className="block-lead">{lead}</p> : null}{children}</div></section>
)

const Card = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <div className="feature-card"><div className="feature-icon">{icon}</div><h3 className="feature-title">{title}</h3><p className="feature-text">{children}</p></div>
)

const Steps = ({ items }: { items: { title: string; text: string }[] }) => (
  <ol className="steps">{items.map((s, i) => <li key={s.title}><span className="step-n">{i + 1}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></li>)}</ol>
)

function Cta({ title }: { title: string }) {
  return <section className="cta"><div className="container"><h2>{title}</h2><div className="hero-actions"><Stores light /></div></div></section>
}

function Home() {
  useEffect(() => { document.title = 'Fixli | Get skilled help. Done right.' }, [])
  return (
    <>
      <section className="hero">
        <div className="hero-bg-glow"></div>
        <div className="container hero-content">
          <div className="hero-badge"><Zap size={16} /> Repairs, installation and building work in Pakistan</div>
          <h1 className="hero-title">Get skilled help.<br />Done right.</h1>
          <p className="hero-subtitle">Say what you need, see prices from nearby professionals, then choose. From a leaking tap to wiring a new house.</p>
          <div className="hero-actions"><Stores /><a className="btn btn-ghost" href="#/how-it-works">See how it works</a></div>
          <ul className="hero-points"><li><CheckCircle2 size={16} /> ID-checked professionals</li><li><CheckCircle2 size={16} /> Prices before you agree</li><li><CheckCircle2 size={16} /> An SOS button for emergencies</li></ul>
        </div>
      </section>

      <Section title="Every kind of home and building job" lead="Over twenty kinds of work, from a quick fix to a full build." tint>
        <div className="chips">{CATEGORIES.slice(0, 16).map((c) => <a key={c.name} href="#/services" className="chip"><c.icon size={16} /> {c.name}</a>)}<a href="#/services" className="chip more">and more →</a></div>
      </Section>

      <Section title="How it works" lead="Three steps. No phone calls, no chasing.">
        <Steps items={[
          { title: 'Say what you need', text: 'Choose the problem, add a photo or a voice note, and pick when. For bigger work, post a project.' },
          { title: 'Compare prices', text: 'Nearby professionals send their price and how soon they can come. You see them before you decide, and nothing is charged until you agree.' },
          { title: 'Get it done, then pay', text: 'Chat in the app while the work happens. For a repair you pay the agreed price in cash and confirm it in the app. Then you can leave a review.' },
        ]} />
      </Section>

      <Section title="Why people use Fixli" tint>
        <div className="features-grid">
          <Card icon={<ShieldCheck size={24} />} title="Checked professionals">Our team reviews each professional's ID and a selfie before they can receive jobs. Reviews come only from people who booked them.</Card>
          <Card icon={<Banknote size={24} />} title="No surprises">You see each professional's price before you agree. Fixli does not take card payments for repairs, and bigger projects are paid stage by stage.</Card>
          <Card icon={<Siren size={24} />} title="Built for emergencies">One tap shows your local emergency numbers and, for urgent home problems, alerts the nearest professional first.</Card>
          <Card icon={<Camera size={24} />} title="Describe it your way">A picture, a voice note or a few words. Say it in English or Urdu.</Card>
          <Card icon={<MessageSquare size={24} />} title="Everything in one place">Chat, photos and the job timeline stay in the app, so if something goes wrong there is a record.</Card>
          <Card icon={<Layers size={24} />} title="Big jobs, step by step">Post a project, compare quotes from professionals and companies, and pay stage by stage as each one is approved.</Card>
        </div>
      </Section>

      <Section title="Are you a professional?" lead="Get requests near you, set your own price and keep your own schedule.">
        <div className="hero-actions"><a className="btn btn-primary" href="#/professionals">How to earn with Fixli</a></div>
      </Section>
      <Cta title="Get the app" />
    </>
  )
}

function Services() {
  return (
    <>
      <PageHead title="Services" lead="Every kind of home and building job, in one app. Examples of what you can ask for:" />
      <Section><div className="features-grid">{CATEGORIES.filter((c) => c.name !== 'Photo or voice, not forms').map((c) => <Card key={c.name} icon={<c.icon size={24} />} title={c.name}>{c.examples}</Card>)}</div>
        <p className="note">Not sure what to choose? Describe the problem with a photo, a voice note or a few words and the app suggests the right service.</p></Section>
      <Cta title="Ask for a price in minutes" />
    </>
  )
}

function HowItWorks() {
  return (
    <>
      <PageHead title="How it works" lead="For customers: from the problem to a finished job." />
      <Section title="A repair or visit">
        <Steps items={[
          { title: 'Say what you need', text: 'Pick the service and the problem, add a photo or a voice note, set your address and when you want someone to come. Some services ask a few short questions so professionals arrive prepared.' },
          { title: 'Compare prices', text: 'Nearby professionals who do that kind of work send a price and how soon they can come. You see their rating, reviews and how many jobs they have done.' },
          { title: 'Choose one', text: 'Pick the professional you like. You can also save favourites and ask for them again.' },
          { title: 'Follow the job', text: 'See them on the way, chat in the app and share a photo if it helps. Both of you confirm when the work starts and when it is finished.' },
          { title: 'Pay and review', text: 'Pay the agreed price to the professional in cash and confirm it in the app. Then leave a rating and a review.' },
        ]} />
      </Section>
      <Section title="If something goes wrong" tint>
        <div className="features-grid">
          <Card icon={<Clock size={24} />} title="Late or no-show">If the professional does not come, tell us and we help you find someone else.</Card>
          <Card icon={<MessageSquare size={24} />} title="Raise a problem">Open a dispute in the app. Our team reads the chat, looks at the photos and the timeline from both sides and decides. You can appeal once.</Card>
          <Card icon={<Star size={24} />} title="Honest reviews">Only people who actually booked a professional can review them.</Card>
        </div>
      </Section>
      <Cta title="Try it when the app launches" />
    </>
  )
}

function Projects() {
  return (
    <>
      <PageHead title="Projects" lead="For bigger work: renovation, building, fit-out. Compare quotes and pay stage by stage." />
      <Section title="From a plan to a finished build">
        <Steps items={[
          { title: 'Post your project', text: 'Describe the work, add photos or a voice note and your location. Choose a budget range if you have one.' },
          { title: 'Receive quotes', text: 'Professionals and companies send a price, the stages they propose and how long it will take. You can also invite people you trust.' },
          { title: 'Award it', text: 'Compare, chat with them, then choose one. The stages and amounts you agreed are written down.' },
          { title: 'Approve each stage', text: 'When a stage is done the professional uploads photos. You approve it or ask for changes. If you do not respond within seven days it is approved automatically.' },
          { title: 'Pay as you go', text: 'Pay each stage directly to the professional after you approve it, or, where card payments are switched on, pay by card before the stage starts. Fixli holds a card payment and releases it when you approve the stage.' },
        ]} />
      </Section>
      <Section title="Protection built in" tint>
        <div className="features-grid">
          <Card icon={<FileCheck size={24} />} title="A written scope">Stages, amounts and what is included are agreed in the app before work starts.</Card>
          <Card icon={<HandCoins size={24} />} title="Pay for progress">You pay for one stage at a time, not the whole project at once.</Card>
          <Card icon={<ShieldCheck size={24} />} title="If a stage is disputed">Raise it in the app. Our team looks at the photos, messages and timeline and decides; a card payment that is held can be refunded.</Card>
        </div>
      </Section>
      <Cta title="Post your first project" />
    </>
  )
}

function Professionals() {
  return (
    <>
      <PageHead title="For professionals" lead="Get requests near you, set your own price and keep your own schedule." />
      <Section title="Why join">
        <div className="features-grid">
          <Card icon={<MapPin size={24} />} title="Work near you">Receive requests for the services and the area you choose. Go online when you want work, offline when you do not.</Card>
          <Card icon={<Banknote size={24} />} title="You set your price">Send your own price and how soon you can come. The customer sees it before they choose you.</Card>
          <Card icon={<Star size={24} />} title="Build a reputation">Ratings and reviews from real customers, and a verified badge once your documents are approved.</Card>
          <Card icon={<Users size={24} />} title="Companies welcome">Small teams and businesses can quote on projects too.</Card>
          <Card icon={<Layers size={24} />} title="Bigger jobs">Quote on projects with stage-by-stage payments, so you know each stage is agreed before you start.</Card>
          <Card icon={<Siren size={24} />} title="Emergency work">Urgent home problems alert the nearest qualified professional first.</Card>
        </div>
      </Section>
      <Section title="How to get started" tint>
        <Steps items={[
          { title: 'Sign up', text: 'Download the app and choose the professional account.' },
          { title: 'Add your services and area', text: 'Pick what you do and where you work. Add photos of past work.' },
          { title: 'Upload your documents', text: 'Your ID and a selfie. Some services also need a licence or insurance.' },
          { title: 'Get approved and start', text: 'Our team reviews your documents. Once approved you can receive requests and send prices.' },
        ]} />
        <p className="note">Fixli charges a small commission on each completed job. You see it in the app before you accept the job.</p>
      </Section>
      <Cta title="Start earning with Fixli" />
    </>
  )
}

function Safety() {
  return (
    <>
      <PageHead title="Safety and trust" lead="Letting someone into your home takes trust. Here is what we do about it." />
      <Section>
        <div className="features-grid">
          <Card icon={<ShieldCheck size={24} />} title="ID and selfie reviewed">Our team checks each professional's ID and a selfie before they can receive jobs. Documents are checked again when they expire.</Card>
          <Card icon={<FileCheck size={24} />} title="Licences where needed">Work such as electrical or gas can require a licence or insurance to be checked first.</Card>
          <Card icon={<Siren size={24} />} title="SOS button">Shows your local emergency numbers and, for urgent home problems such as a gas or water leak, alerts the nearest professional first. Always call emergency services if anyone is in danger.</Card>
          <Card icon={<Users size={24} />} title="Trusted contacts">Add people you trust to your account for safety situations.</Card>
          <Card icon={<Star size={24} />} title="Real reviews">Only people who booked a professional can review them.</Card>
          <Card icon={<MessageSquare size={24} />} title="A record of everything">Chat, photos and the timeline stay in the app. Keep conversations in the app: sharing phone numbers in chat is flagged.</Card>
        </div>
      </Section>
      <Section title="Reporting a problem" tint lead="You can report a person or a job from inside the app at any time. Our team reviews safety reports, can suspend an account, and keeps a record of every decision.">
        <p className="note">Your data: we collect only what the app needs and you can delete your account in the app. Read the <a href="/privacy.html">Privacy Policy</a>.</p>
      </Section>
      <Cta title="Get the app" />
    </>
  )
}

function Pricing() {
  return (
    <>
      <PageHead title="Prices and payments" lead="Simple and clear. You see the price before you agree to anything." />
      <Section>
        <div className="features-grid">
          <Card icon={<Banknote size={24} />} title="Asking is free">Ask for prices and compare them at no cost. Nothing is charged until you agree.</Card>
          <Card icon={<Wrench size={24} />} title="Repairs: pay in cash">Pay the agreed price to the professional and confirm it in the app. There are no card payments for repairs.</Card>
          <Card icon={<Layers size={24} />} title="Projects: stage by stage">Pay each stage directly after you approve it, or, where card payments are on, by card before the stage starts, released to the professional when you approve it.</Card>
          <Card icon={<HandCoins size={24} />} title="Fees">Professionals set their own prices. Fixli charges the professional a small commission on completed jobs, shown to them before they accept.</Card>
        </div>
        <p className="note">Prices depend on the work and the professional, so this site does not quote them. You always see the price in the app first.</p>
      </Section>
      <Cta title="See prices near you" />
    </>
  )
}

function Help() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <>
      <PageHead title="Help" lead="Answers to the questions people ask most." />
      <Section>
        <div className="faq">{FAQ.map((f, i) => (
          <div key={f.q} className="faq-item">
            <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{f.q}<ChevronDown size={18} className={open === i ? 'flip' : ''} /></button>
            {open === i ? <p>{f.a}</p> : null}
          </div>
        ))}</div>
        <p className="note">Still stuck? <a href="#/contact">Contact us</a>.</p>
      </Section>
    </>
  )
}

function Contact() {
  return (
    <>
      <PageHead title="Contact" lead="We are here to help." />
      <Section>
        <div className="features-grid">
          <Card icon={<MessageSquare size={24} />} title="Help with a job">Open the job in the app and use Help. We can see the chat and timeline, which is the fastest way to sort a problem out.</Card>
          <Card icon={<ShieldCheck size={24} />} title="Privacy and your data">Write to <a href="mailto:privacy@fixli.pk">privacy@fixli.pk</a> for access, correction or deletion, including if you cannot open the app.</Card>
          <Card icon={<FileCheck size={24} />} title="Legal">Read the <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy Policy</a>, or see how to <a href="/delete-account.html">delete your account</a>.</Card>
        </div>
      </Section>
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
