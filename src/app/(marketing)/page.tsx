import Link from 'next/link';
import { ArrowRight, Check, EyeOff, MapPin, Navigation, Plus, Signal, Users } from 'lucide-react';
import LandingNav from '@/components/landing/LandingNav';
import SkateStage from '@/components/landing/SkateStage';
import Halftone from '@/components/landing/Halftone';
import ManifestoFill from '@/components/landing/ManifestoFill';
import RevealOnScroll from '@/components/landing/RevealOnScroll';
import { delay } from '@/components/landing/delay';
import './landing.css';

const MANIFESTO =
  "Nobody wants to push through Lagos traffic to an *empty* *plaza.* Sesh shows you which spots are live, who's already rolling and when the crew pulls up, so you skate *more* and guess *less.*";

const STEPS = [
  {
    title: 'Find a spot',
    body: 'Browse verified spots across Lagos, from plazas and stair sets to rails, banks and flatground. Filter by area and obstacle.',
    icon: MapPin,
  },
  {
    title: "See who's there",
    body: 'Every spot shows how many skaters are there right now, so you know the session is going before you leave.',
    icon: Users,
  },
  {
    title: 'Join the session',
    body: 'Roll up, check local notes for the best time to skate, and share your location so the crew can find you.',
    icon: Navigation,
  },
  {
    title: 'Add new spots',
    body: 'Found a hidden gem? Drop it on the map with its obstacles, surface and notes so the whole scene can skate it.',
    icon: Plus,
  },
];

const STRIP = [
  { label: 'Live counts on every spot', icon: Users },
  { label: 'Ghost mode whenever you want it', icon: EyeOff },
  { label: 'Built to run on low data', icon: Signal },
];

export default function LandingPage() {
  return (
    <div className="sl">
      <div className="sl-grain" aria-hidden="true" />
      <RevealOnScroll />
      <LandingNav />

      <main>
        {/* Hero */}
        <section className="sl-hero" aria-labelledby="sl-hero-title">
          <Halftone size={360} style={{ left: -150, top: -120 }} />
          <div className="sl-wrap sl-hero-grid">
            <div>
              <p className="sl-eyebrow sl-in" style={delay(0.2)}>
                <span className="sl-dot" aria-hidden="true" />
                <span className="sl-label" style={{ color: 'var(--sl-ink-80)' }}>
                  Live in Lagos
                </span>
              </p>

              <h1 id="sl-hero-title" className="sl-h1">
                <span className="sl-h1-line">
                  <span className="sl-in" style={delay(0.32)}>
                    Find the
                  </span>
                </span>
                <span className="sl-h1-line sl-h1-line--last">
                  <span className="sl-h1-clip">
                    <span className="sl-in" style={delay(0.46)}>
                      <em>sesh.</em>
                    </span>
                  </span>
                  <svg className="sl-swoosh" viewBox="0 0 340 30" fill="none" aria-hidden="true">
                    <path
                      d="M4 20 C 70 8, 150 6, 220 12 S 310 22, 336 9"
                      stroke="currentColor"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="sl-lede sl-in" style={delay(0.66)}>
                <strong>Live skater counts on every verified spot in Lagos.</strong>{' '}
                See who&apos;s rolling in Surulere, Yaba or on the Island before you
                sit in traffic to get there.
              </p>

              <div className="sl-actions sl-in" style={delay(0.82)}>
                <Link href="/explore" className="sl-btn sl-btn--primary">
                  Open the map
                  <span className="sl-btn-arrow" aria-hidden="true">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
                <a href="#how-it-works" className="sl-btn sl-btn--ghost">
                  How it works
                </a>
              </div>
            </div>

            <div style={delay(0.4)}>
              <SkateStage />
            </div>
          </div>
        </section>

        {/* What you get, in one line each */}
        <div className="sl-strip">
          <div className="sl-wrap sl-strip-inner">
            {STRIP.map(({ label, icon: Icon }, i) => (
              <span key={label} className="sl-strip-item sl-in" style={delay(1 + i * 0.12)}>
                <Icon aria-hidden="true" />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Manifesto */}
        <section className="sl-manifesto" aria-label="Why Sesh">
          <Halftone size={520} style={{ left: -260, top: '18%' }} />
          <Halftone size={440} style={{ right: -200, bottom: '-6%' }} />
          <div className="sl-wrap">
            <span className="sl-label">(Why Sesh)</span>
            <ManifestoFill text={MANIFESTO} />
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="sl-wrap" style={{ scrollMarginTop: 96 }} aria-labelledby="sl-how-title">
          <header className="sl-section-head" data-reveal>
            <h2 id="sl-how-title" className="sl-h2">
              How it
              <br />
              works
            </h2>
            <p>Four steps from your front door to the session. No group-chat roll calls, no wasted trips.</p>
          </header>

          <ol className="sl-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="sl-step" data-reveal style={delay(i * 0.06)}>
                <span className="sl-step-num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <span className="sl-step-icon" aria-hidden="true">
                  <step.icon className="h-5 w-5" />
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* Audiences */}
        <section className="sl-wrap sl-audiences" aria-label="Who Sesh is for">
          <article id="for-skaters" className="sl-panel sl-panel--invert" style={{ scrollMarginTop: 96 }} data-reveal>
            <Halftone />
            <span className="sl-label">For skaters</span>
            <h3>
              Stop
              <br />
              guessing.
            </h3>
            <p>
              See live counts, read notes from skaters who ride the spot, and share
              your location only when you want to. Ghost mode hides you anytime, no
              questions asked.
            </p>
            <ul className="sl-ticks">
              {['Live counts on every spot', 'Obstacles, surface and best-time notes', 'Ghost mode keeps your session private'].map(
                (item) => (
                  <li key={item}>
                    <Check aria-hidden="true" />
                    {item}
                  </li>
                )
              )}
            </ul>
            <div className="sl-panel-foot">
              <Link href="/signup" className="sl-btn sl-btn--primary">
                Create your account
                <span className="sl-btn-arrow" aria-hidden="true">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </article>

          <article id="for-brands" className="sl-panel sl-panel--plain" style={{ ...delay(0.1), scrollMarginTop: 96 }} data-reveal>
            <span className="sl-label">For brands</span>
            <h3>
              Back the
              <br />
              scene.
            </h3>
            <p>
              Sponsor weekly challenges and reach Nigerian skaters directly. Put your
              gear in front of the people actually skating, not just scrolling.
            </p>
            <ul className="sl-ticks">
              {['Sponsor weekly spot challenges', 'Reach Lagos skaters where they skate', 'Support the scene, grow your name'].map(
                (item) => (
                  <li key={item}>
                    <Check aria-hidden="true" />
                    {item}
                  </li>
                )
              )}
            </ul>
            <div className="sl-panel-foot">
              <a href="mailto:seshapp.help@gmail.com?subject=Brand%20partnership%20%E2%80%94%20Sesh" className="sl-btn sl-btn--accent">
                Talk to us
                <span className="sl-btn-arrow" aria-hidden="true">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </a>
            </div>
          </article>
        </section>

        {/* Final call */}
        <div className="sl-final-wrap">
          <Halftone size={500} style={{ left: '50%', top: '6%', marginLeft: -250 }} />
        <section className="sl-wrap sl-final" aria-labelledby="sl-final-title">
          <h2 id="sl-final-title" className="sl-final-title" data-reveal>
            <span>See you at</span>
            <span>
              the <em>sesh.</em>
            </span>
          </h2>
          <p data-reveal style={delay(0.1)}>
            The map is open. Find a spot, check who&apos;s there, and go skate.
          </p>
          <div className="sl-actions" data-reveal style={delay(0.2)}>
            <Link href="/explore" className="sl-btn sl-btn--accent">
              Open the map
              <span className="sl-btn-arrow" aria-hidden="true">
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
            <Link href="/signup" className="sl-btn sl-btn--ghost">
              Create an account
            </Link>
          </div>
        </section>
        </div>
      </main>

      <footer className="sl-footer">
        <div className="sl-wrap sl-footer-inner">
          <div className="sl-footer-brand">
            <span className="sl-logo">
              sesh<span>.</span>
            </span>
            <span>Built in Lagos.</span>
          </div>
          <nav aria-label="Footer navigation">
            <Link href="/login">Log in</Link>
            <Link href="/signup">Sign up</Link>
            <a href="#how-it-works">How it works</a>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <a href="mailto:seshapp.help@gmail.com">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
