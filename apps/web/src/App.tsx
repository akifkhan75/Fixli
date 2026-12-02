import { Wrench, ShieldCheck, Zap, Sparkles, Banknote, Siren } from 'lucide-react'
import './index.css'

// Everything on this page describes what the app does today. The store buttons appear only when the
// store links are set at build time (doc 25 O14); until then the page says so plainly instead of
// linking nowhere.
const APP_STORE = import.meta.env.VITE_APP_STORE_URL as string | undefined
const PLAY_STORE = import.meta.env.VITE_PLAY_STORE_URL as string | undefined
const isUrl = (u?: string): u is string => !!u && /^https:\/\//.test(u)

function StoreButtons() {
  if (!isUrl(APP_STORE) && !isUrl(PLAY_STORE)) {
    return <span className="btn btn-outline" role="status">The app is coming soon to the App Store and Google Play</span>
  }
  return (
    <>
      {isUrl(APP_STORE) ? <a className="btn btn-primary" href={APP_STORE} rel="noopener">Download on the App Store</a> : null}
      {isUrl(PLAY_STORE) ? <a className="btn btn-primary" href={PLAY_STORE} rel="noopener">Get it on Google Play</a> : null}
    </>
  )
}

function App() {
  return (
    <>
      <nav className="navbar" aria-label="Main">
        <div className="container nav-content">
          <a href="/" className="nav-logo">Fixli</a>
          <div className="nav-links">
            <a href="#how-it-works" className="nav-link">How it works</a>
            <a href="#professionals" className="nav-link">For professionals</a>
            <a href="#safety" className="nav-link">Safety</a>
          </div>
        </div>
      </nav>

      <main>
        <section className="hero">
          <div className="hero-bg-glow"></div>
          <div className="container hero-content">
            <div className="hero-badge animate-fade-in">
              <Sparkles size={16} style={{ marginRight: 8 }} />
              Repairs, installation and building work in Pakistan
            </div>
            <h1 className="hero-title animate-fade-in-delayed">
              Any work.<br />Done right.
            </h1>
            <p className="hero-subtitle animate-fade-in-delayed">
              Say what you need, see prices from nearby professionals, then choose. From a leaking tap to wiring a new house.
            </p>
            <div className="hero-actions animate-fade-in-delayed">
              <StoreButtons />
            </div>
          </div>
        </section>

        <section id="how-it-works" className="features">
          <div className="container">
            <h2 className="hero-title" style={{ fontSize: '48px', textAlign: 'center', marginBottom: 64 }}>How it works</h2>
            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon"><Zap size={24} /></div>
                <h3 className="feature-title">1. Say what you need</h3>
                <p className="feature-text">Tap a picture, add a photo or a voice note, and choose when. For bigger work, post a project and professionals and companies send prices.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Wrench size={24} /></div>
                <h3 className="feature-title">2. Compare prices</h3>
                <p className="feature-text">Nearby professionals send their price and how soon they can come. You see them before you decide, and nothing is charged until you agree.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Banknote size={24} /></div>
                <h3 className="feature-title">3. Pay when the work is done</h3>
                <p className="feature-text">For a repair, pay the agreed price to the professional in cash and confirm it in the app. Larger projects are paid stage by stage: directly after you approve each stage, or, where card payments are on, by card before the stage starts, released to the professional when you approve it.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="professionals" className="features">
          <div className="container">
            <h2 className="hero-title" style={{ fontSize: '40px', textAlign: 'center', marginBottom: 32 }}>For professionals</h2>
            <p className="feature-text" style={{ maxWidth: 640, margin: '0 auto', textAlign: 'center' }}>
              Get requests near you, set your own price, and keep your own schedule. Our team checks your ID and a selfie before you can take jobs.
              Fixli charges a small commission on each completed job, shown in the app before you accept it.
            </p>
          </div>
        </section>

        <section id="safety" className="features">
          <div className="container">
            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon"><ShieldCheck size={24} /></div>
                <h3 className="feature-title">ID checked</h3>
                <p className="feature-text">Every professional's ID and selfie are reviewed by our team before they can receive jobs. Reviews come only from people who booked them.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Siren size={24} /></div>
                <h3 className="feature-title">An SOS button</h3>
                <p className="feature-text">One tap shows your local emergency numbers and, for urgent home problems, alerts the nearest professional first. Always call emergency services yourself if anyone is in danger.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="container" style={{ padding: '48px 0', display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'center' }}>
        <a href="/privacy.html" className="nav-link">Privacy</a>
        <a href="/terms.html" className="nav-link">Terms</a>
        <a href="/delete-account.html" className="nav-link">Delete your account</a>
      </footer>
    </>
  )
}

export default App
