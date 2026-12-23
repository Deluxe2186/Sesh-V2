import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import LandingNav from '@/components/landing/LandingNav';
import SpotLine from '@/components/line/SpotLine';
import LiveMapPreview from '@/components/landing/LiveMapPreview';
import DotField from '@/components/landing/DotField';
import ManifestoFill from '@/components/landing/ManifestoFill';
import RevealOnScroll from '@/components/landing/RevealOnScroll';
import { delay } from '@/components/landing/delay';
import './landing.css';

const MANIFESTO =
  "Nobody wants to push through Lagos traffic to an *empty* *plaza.* Sesh shows you which spots are live, who's already rolling and when the crew pulls up, so you skate *more* and guess *less.*";

const HERO_LINE = ['Bank', 'Ledge', 'Stairs', 'Rail', 'Gap', 'Manual pad', 'Ramp', 'Flatground'];

const STEPS = [
  {
    title: 'Find a spot',
    body: 'Browse verified spots across Lagos, from plazas and stair sets to rails, banks and flatground. Filter by area and obstacle.',
  },
  {
    title: "See who's there",
    body: 'Every spot shows how many skaters are there right now, so you know the session is going before you leave.',
  },
  {
    title: 'Join the session',
    body: 'Roll up, check local notes for the best time to skate, and join so the count goes up for the next person.',
  },
  {
    title: 'Add new spots',
    body: 'Found a hidden gem? Send it in with its obstacles, surface and notes so the whole scene can skate it.',
  },
];

export default function LandingPage() {
  return (
    <div className="sl">
      <RevealOnScroll />
      <LandingNav />

      <main>
        {/* Hero: the headline stands on the ground the board rolls along. */}
        <section className="sl-hero" aria-labelledby="sl-hero-title">
          <div className="sl-wrap">
            <h1 id="sl-hero-title" className="sl-h1">
              <span className="sl-h1-line">
                <span className="sl-in" style={delay(0.1)}>
                  Find the
                </span>
              </span>{' '}
              <span className="sl-h1-line">
                <span className="sl-in" style={delay(0.22)}>
                  <em>sesh.</em>
                </span>
              </span>
            </h1>
          </div>

          <div className="sl-hero-line">
            <SpotLine obstacles={HERO_LINE} rolling draw />
          </div>

          <div className="sl-hero-ground">
            <div className="sl-wrap sl-hero-grid">
              <div>
                <p className="sl-lede sl-in" style={delay(0.4)}>
                  Live skater counts on every verified spot in Lagos. See who&apos;s rolling in
                  Surulere, Yaba or on the Island before you sit in traffic to get there.
                </p>
                <div className="sl-actions sl-in" style={delay(0.5)}>
                  <Link href="/explore" className="sl-btn sl-btn--accent">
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

              <div style={delay(0.35)}>
                <LiveMapPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Manifesto */}
        <section className="sl-manifesto" aria-label="Why Sesh">
          <div className="sl-wrap">
            <ManifestoFill text={MANIFESTO} />
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="sl-wrap" style={{ scrollMarginTop: 96 }} aria-labelledby="sl-how-title">
          <header className="sl-section-head" data-reveal>
            <h2 id="sl-how-title" className="sl-h2">
              Every spot is a line
            </h2>
            <p>
              Sesh draws each spot from what&apos;s really there to skate. When the board is rolling,
              somebody is on it.
            </p>
          </header>

          <div className="sl-demo">
            <figure className="sl-demo-card" data-reveal>
              <SpotLine obstacles={['Ledge', 'Bank', 'Stairs']} />
              <figcaption>
                <strong>Nobody there yet</strong>
                <span>Start one, and people who follow the spot hear about it.</span>
              </figcaption>
            </figure>
            <figure className="sl-demo-card sl-demo-card--live on-live" data-reveal style={delay(0.08)}>
              <SpotLine obstacles={['Rail', 'Gap', 'Ramp']} rolling />
              <figcaption>
                <strong>Session on</strong>
                <span>The count is live, so you know before you leave the house.</span>
              </figcaption>
            </figure>
          </div>

          <ol className="sl-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="sl-step" data-reveal style={delay(i * 0.06)}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Audiences */}
        <section className="sl-wrap sl-audiences" aria-label="Who Sesh is for">
          <article id="for-skaters" className="sl-panel sl-panel--invert" style={{ scrollMarginTop: 96 }} data-reveal>
            <span className="sl-label">For skaters</span>
            <h3>
              Stop guessing.
            </h3>
            <p>
              See live counts, read notes from skaters who ride the spot, and share
              your location only when you want to.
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
              Back the scene.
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
              <a href="mailto:seshapp.help@gmail.com?subject=Brand%20partnership%20%E2%80%94%20Sesh" className="sl-btn sl-btn--primary">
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
          <DotField />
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
