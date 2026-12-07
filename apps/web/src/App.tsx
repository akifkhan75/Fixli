import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ShieldCheck, Siren, Banknote, Wrench, Camera, MessageSquare, Star, MapPin, Clock, Users, FileCheck, HandCoins, Layers, ChevronDown, Menu, X, Smartphone, CheckCircle2, Wallet, BadgeCheck, ClipboardList } from 'lucide-react'
import { CATEGORIES, FAQ, HOW_STEPS, PROJECT_STEPS, PRO_STEPS, SAFETY_LAYERS, SERVICE_GROUPS } from './content'
import { ChatThread, CustomerHome, Earnings, Offers, Phone, ProjectQuotes, ProjectStages, RequestJob, Sos, Tracking, VerifyDocs, WorkerToday } from './screens'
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
          {PAGES.map((p) => <a key={p.path} href={`#${p.path}`} className={`nav-link ${route === p.path ? 'active' : ''}`} onClick={() => setOpen(false)}>{p.label}</a>)}
          <a className="btn btn-dark btn-sm nav-mobile-cta" href="#/professionals" onClick={() => setOpen(false)}>Earn with Fixli</a>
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

function PageHead({ title, lead, image, imageAlt }: { title: string; lead: string; image?: string; imageAlt?: string }) {
  useEffect(() => { document.title = `${title} | Fixli` }, [title])
  if (!image) {
    return <header className="pagehead"><div className="container"><h1>{title}</h1><p>{lead}</p></div></header>
  }
  return (
    <header className="pagehead has-scene">
      <div className="container pagehead-grid">
        <div className="pagehead-copy"><h1>{title}</h1><p>{lead}</p></div>
        <div className="pagehead-visual"><img src={image} alt={imageAlt ?? ''} width={960} height={540} /></div>
      </div>
    </header>
  )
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
const Scene = ({ src, alt, caption }: { src: string; alt: string; caption: string }) => (
  <figure className="scene"><img src={src} alt={alt} width={1200} height={675} loading="lazy" /><figcaption>{caption}</figcaption></figure>
)
const Flow = ({ items }: { items: { title: string; text: string }[] }) => (
  <div className="flow-steps">{items.map((s, i) => (
    <div className="flow-step" key={s.title}><span className="flow-num">{i + 1}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></div>
  ))}</div>
)
const HOW_SCREEN = { request: <RequestJob />, offers: <Offers />, tracking: <Tracking />, chat: <ChatThread /> } as const

function Home() {
  const [who, setWho] = useState<'customer' | 'pro'>('customer')
  useEffect(() => { document.title = 'Fixli | Get skilled help. Done right.' }, [])
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <img className="hero-brand" src="/brand/logo-light.png" alt="Fixli" width="168" height="56" />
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
          <div className="hero-art" aria-hidden={false}>
            {who === 'customer' ? <><Phone label="Fixli app: choose a service"><CustomerHome /></Phone><Phone label="Fixli app: compare prices"><Offers /></Phone></> : <><Phone label="Fixli app: earnings"><Earnings /></Phone><Phone label="Fixli app: a new request"><WorkerToday /></Phone></>}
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
  const listed = CATEGORIES.filter((c) => c.name !== 'Photo or voice, not forms')
  return (
    <>
      <PageHead
        title="Services"
        lead="Every kind of home and building job in one app — from a leaking tap to a full build. Pick a trade or describe the problem with a photo or voice note."
        image="/scenes/services.jpg"
        imageAlt="Electrician working on a residential switchboard"
      />
      <Band tone="white">
        <Reveal>
          <div className="scene-pair">
            <Scene src="/scenes/services.jpg" alt="Professional electrical work in a home" caption="Trades you actually need at the door: electrical, plumbing, AC, gas, cleaning, construction and more." />
            <div className="screen-rail"><Phone label="Fixli app: choose a service"><CustomerHome /></Phone></div>
          </div>
        </Reveal>
        <Reveal>
          <div className="pill-row">
            <span className="pill"><CheckCircle2 size={15} /> Photo or voice — no long forms</span>
            <span className="pill"><CheckCircle2 size={15} /> Prices before you agree</span>
            <span className="pill"><CheckCircle2 size={15} /> Favourites for next time</span>
          </div>
        </Reveal>
      </Band>
      <Band>
        <Reveal><Heading kicker="Catalogue" title="Browse by kind of work" sub="Examples of what people ask for. The live list in the app can grow as more services open in your city." /></Reveal>
        {SERVICE_GROUPS.map((group) => {
          const items = listed.filter((c) => c.group === group)
          if (!items.length) return null
          return (
            <Reveal key={group}>
              <div className="service-group">
                <h3>{group}</h3>
                <div className="service-grid">
                  {items.map((c) => (
                    <div className="service-card" key={c.name}>
                      <span className="tile-i"><c.icon size={22} /></span>
                      <b>{c.name}</b>
                      <small>{c.examples}</small>
                      <p className="detail">{c.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          )
        })}
        <p className="note">Not sure what to choose? Describe the problem with a photo, a voice note or a few words and the app suggests the right service.</p>
      </Band>
      <Band tone="white">
        <Split
          copy={<>
            <Heading kicker="In the app" title="Ask once, get several prices" sub="Nearby professionals see your request and send their price and how soon they can come. You compare rating, reviews and jobs done, then choose." />
            <Ticks items={['Nothing charged until you agree', 'Chat stays in the app as a record', 'For renovations and builds, use Projects']} />
            <div className="actions" style={{ marginTop: 28 }}><a className="btn btn-primary" href="#/how-it-works">See how a booking works</a></div>
          </>}
          art={<Phone label="Fixli app: compare prices"><Offers /></Phone>}
        />
        <Illustration />
      </Band>
      <Cta title="Ask for a price in minutes" />
    </>
  )
}

function HowItWorks() {
  return (
    <>
      <PageHead
        title="How it works"
        lead="From the problem to a finished job — without phone-tag or guessing the price. Here is the full path for a repair or visit."
        image="/scenes/how-it-works.jpg"
        imageAlt="Customer booking help on a phone as a professional arrives"
      />
      <Band tone="white">
        <Reveal>
          <div className="scene-pair">
            <Scene src="/scenes/how-it-works.jpg" alt="Booking Fixli while a professional arrives" caption="Say what you need, compare prices nearby, then follow the job in the app until it is done and paid." />
            <div className="screen-rail"><Phone label="Fixli app: new request"><RequestJob /></Phone></div>
          </div>
        </Reveal>
      </Band>
      <Band>
        <Reveal><Heading center kicker="Step by step" title="A repair or visit, end to end" sub="The same flow whether it is a fan, a leak or an AC that will not cool." /></Reveal>
        <Reveal><Flow items={HOW_STEPS} /></Reveal>
      </Band>
      <Band tone="white">
        {HOW_STEPS.map((step, i) => (
          <div key={step.title} style={{ marginBottom: i === HOW_STEPS.length - 1 ? 0 : 56 }}>
            <Split
              flip={i % 2 === 1}
              copy={<><Heading kicker={`Step ${i + 1}`} title={step.title} sub={step.text} /></>}
              art={<Phone label={`Fixli app: ${step.title}`}>{HOW_SCREEN[step.screen]}</Phone>}
            />
          </div>
        ))}
        <Illustration />
      </Band>
      <Band>
        <Reveal><Heading kicker="If something goes wrong" title="We help you sort it out" sub="Jobs do not always go perfectly. The app keeps the evidence so support can decide fairly." /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<Clock size={22} />} title="Late or no-show">If the professional does not come, tell us in the app and we help you find someone else.</Card>
          <Card icon={<MessageSquare size={22} />} title="Raise a problem">Open a dispute. Our team reads the chat, photos and timeline from both sides and decides. You can appeal once.</Card>
          <Card icon={<Star size={22} />} title="Honest reviews">Only people who actually booked a professional can review them.</Card>
        </div></Reveal>
        <p className="note">Bigger work like renovations uses <a href="#/projects">Projects</a> — quotes with stages, photo approvals and pay-for-progress.</p>
      </Band>
      <Cta title="Try it when the app launches" />
    </>
  )
}

function Projects() {
  return (
    <>
      <PageHead
        title="Projects"
        lead="For renovations, builds and fit-outs. Compare detailed quotes, lock a written scope, then pay stage by stage as work is approved."
        image="/scenes/projects.jpg"
        imageAlt="Kitchen renovation in progress"
      />
      <Band tone="white">
        <Reveal>
          <div className="scene-pair">
            <Scene src="/scenes/projects.jpg" alt="Kitchen renovation stages underway" caption="Grey structure, tiling, electrical and finishing — each stage has photos, an amount and your approval." />
            <div className="screen-rail"><Phone label="Fixli app: project stages"><ProjectStages /></Phone></div>
          </div>
        </Reveal>
      </Band>
      <Band>
        <Reveal><Heading center kicker="The flow" title="From a plan to a finished build" /></Reveal>
        <Reveal><Flow items={PROJECT_STEPS} /></Reveal>
      </Band>
      <Band tone="white">
        <Split
          copy={<>
            <Heading kicker="Quotes" title="Compare more than a single number" sub="Each quote shows the total, the stages proposed and how long the work should take. Invite people you already trust, or wait for nearby companies and professionals to respond." />
            <Ticks items={['Stages and amounts written before work starts', 'Chat before you award', 'Companies and solo professionals can quote']} />
          </>}
          art={<Phone label="Fixli app: project quotes"><ProjectQuotes /></Phone>}
        />
        <div style={{ marginTop: 64 }}>
          <Split
            flip
            copy={<>
              <Heading kicker="Approvals" title="See the work before you pay for it" sub="When a stage is done, the professional uploads photos. You approve or ask for changes. If you do not respond in seven days, the stage is approved automatically so the job does not stall." />
              <Ticks items={['Photo proof on every stage', 'Ask for changes in the app', 'Pay after approval — or held card release where enabled']} />
            </>}
            art={<Phone label="Fixli app: approve a stage"><ProjectStages /></Phone>}
          />
        </div>
        <Illustration />
      </Band>
      <Band>
        <Reveal><Heading kicker="Protection" title="Built in, not bolted on" /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<FileCheck size={22} />} title="A written scope">Stages, amounts and what is included are agreed in the app before work starts.</Card>
          <Card icon={<HandCoins size={22} />} title="Pay for progress">You pay for one stage at a time, not the whole project at once.</Card>
          <Card icon={<ShieldCheck size={22} />} title="If a stage is disputed">Raise it in the app. Our team looks at the photos, messages and timeline; a held card payment can be refunded.</Card>
        </div></Reveal>
      </Band>
      <Cta title="Post your first project" text="Free to post. You only pay when stages are agreed and approved." />
    </>
  )
}

function Professionals() {
  return (
    <>
      <PageHead
        title="For professionals"
        lead="Get requests near you, set your own price and keep your own schedule. Get checked once, then go online when you want work."
        image="/scenes/professionals.jpg"
        imageAlt="Professional checking job requests on a phone"
      />
      <Band tone="dark">
        <Split
          copy={<>
            <Heading kicker="Why Fixli" title="More work, on your terms" sub="Go online when you want jobs, offline when you do not. Customers see your price first — you are not undercut in silence." />
            <Ticks items={['Requests for your services and area only', 'Commission shown before you accept', 'Verified badge after documents are approved', 'Quote on projects with stage payments']} />
          </>}
          art={<div className="duo-phones"><Phone label="Fixli app: a new request"><WorkerToday /></Phone><Phone label="Fixli app: earnings"><Earnings /></Phone></div>}
        />
        <Illustration />
      </Band>
      <Band tone="white">
        <Reveal>
          <div className="scene-pair">
            <Scene src="/scenes/professionals.jpg" alt="Tradesperson reviewing nearby job requests" caption="Stay in your area, send prices on jobs that fit your skills, and track what you keep after commission." />
            <div className="screen-rail"><Phone label="Fixli app: verification"><VerifyDocs /></Phone></div>
          </div>
        </Reveal>
      </Band>
      <Band>
        <Reveal><Heading center kicker="Benefits" title="Built for people who do the work" /></Reveal>
        <Reveal><div className="cards3">
          <Card icon={<MapPin size={22} />} title="Work near you">Requests for your services and area, nothing else.</Card>
          <Card icon={<Banknote size={22} />} title="You set your price">The customer sees it before they choose you.</Card>
          <Card icon={<BadgeCheck size={22} />} title="Verified badge">ID, selfie and any required licence reviewed by our team.</Card>
          <Card icon={<Star size={22} />} title="Build a reputation">Reviews only from customers who booked you.</Card>
          <Card icon={<Layers size={22} />} title="Bigger jobs">Quote on projects with stages agreed before you start.</Card>
          <Card icon={<Siren size={22} />} title="Emergency work">Urgent home problems alert the nearest qualified professional first.</Card>
        </div></Reveal>
      </Band>
      <Band tone="white">
        <Reveal><Heading center kicker="Get started" title="Four steps to your first job" /></Reveal>
        <Reveal><Flow items={PRO_STEPS} /></Reveal>
        <Split
          copy={<>
            <Heading kicker="Documents" title="Get checked once" sub="Upload your ID and a selfie in the app. Some services also need a licence or insurance. When they expire, we ask again so your verified badge stays meaningful." />
            <Ticks items={['Clear status for each document', 'Companies and small teams can quote on projects', 'Earnings view shows cash jobs and commission']} />
          </>}
          art={<div className="duo-phones"><Phone label="Fixli app: documents"><VerifyDocs /></Phone><Phone label="Fixli app: earnings"><Earnings /></Phone></div>}
        />
        <p className="note">Fixli charges a small commission on each completed job. You see it in the app before you accept.</p>
        <Illustration />
      </Band>
      <Cta title="Start earning with Fixli" text="Get checked once, then take jobs on your own schedule." />
    </>
  )
}

function Safety() {
  const icons = [ShieldCheck, FileCheck, Siren, Users, Star, ClipboardList]
  return (
    <>
      <PageHead
        title="Safety and trust"
        lead="Letting someone into your home takes trust. Fixli checks professionals, keeps a record of every job, and puts SOS within one tap."
        image="/scenes/safety.jpg"
        imageAlt="Keys and phone ready for a trusted home visit"
      />
      <Band tone="white">
        <Reveal>
          <div className="scene-pair">
            <Scene src="/scenes/safety.jpg" alt="Home keys and safety essentials" caption="ID checks, real reviews, in-app chat records and SOS — so help at your door is never a blank cheque." />
            <div className="screen-rail"><Phone label="Fixli app: SOS"><Sos /></Phone></div>
          </div>
        </Reveal>
      </Band>
      <Band>
        <Reveal><Heading center kicker="Layers of trust" title="What we put between you and a stranger at the door" /></Reveal>
        <Reveal><div className="cards3">
          {SAFETY_LAYERS.map((layer, i) => {
            const Icon = icons[i] ?? ShieldCheck
            return <Card key={layer.title} icon={<Icon size={22} />} title={layer.title}>{layer.text}</Card>
          })}
        </div></Reveal>
      </Band>
      <Band tone="white">
        <Split
          copy={<>
            <Heading kicker="Emergencies" title="Help when it cannot wait" sub="The SOS button shows local emergency numbers. For urgent home problems such as a gas or water leak, it also alerts the nearest qualified professional first." />
            <Ticks items={['Police, ambulance and fire numbers on screen', 'Nearest pro alert for urgent home faults', 'Always call emergency services yourself if anyone is in danger']} />
            <p className="note" style={{ marginTop: 20 }}>Fixli is not an emergency service.</p>
          </>}
          art={<Phone label="Fixli app: SOS"><Sos /></Phone>}
        />
        <div style={{ marginTop: 64 }}>
          <Split
            flip
            copy={<>
              <Heading kicker="Report" title="Tell us, any time" sub="You can report a person or a job from inside the app. Our team reviews safety reports, can suspend an account, and keeps a record of every decision." />
              <Ticks items={['Report from the job or profile', 'Accounts can be suspended', 'Decisions are audited']} />
              <p className="note" style={{ marginTop: 20 }}>Your data: we collect only what the app needs and you can delete your account in the app. Read the <a href="/privacy.html">Privacy Policy</a>.</p>
            </>}
            art={<Phone label="Fixli app: verification status"><VerifyDocs /></Phone>}
          />
        </div>
        <Illustration />
      </Band>
      <Cta title="Get the app" text="ID-checked professionals, real reviews and SOS when you need it." />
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
