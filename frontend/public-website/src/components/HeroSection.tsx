import { Button } from './ui';
import './HeroSection.css';

const architectureNodes = [
  { label: 'CloudFront', meta: 'edge', icon: 'CDN', tone: 'sky' },
  { label: 'Cognito Auth', meta: 'JWT', icon: '🔒', tone: 'violet' },
  { label: 'Lambda Functions', meta: '12 fns', icon: 'λ', tone: 'primary' },
  { label: 'DynamoDB', meta: 'on-demand', icon: 'DB', tone: 'accent' },
] as const;

const toneClasses: Record<string, string> = {
  primary: 'bg-theme-primary text-theme-text-inverse',
  accent: 'bg-theme-accent text-theme-text-inverse',
  sky: 'bg-sky-500 text-white',
  violet: 'bg-violet-500 text-white',
};

export function HeroSection() {
  const scrollToArchitecture = () => {
    // The architecture section is lazy-loaded, so the #architecture element
    // may not exist yet on first click. Retry until it mounts (the Suspense
    // boundary usually resolves within a few frames) instead of only setting
    // the hash, which does not scroll once the element appears.
    const maxAttempts = 40;
    let attempts = 0;

    const tryScroll = () => {
      const section = document.getElementById('architecture');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        // Reflect the destination in the URL without triggering the
        // browser's own (broken, pre-render) anchor jump.
        if (window.location.hash !== '#architecture') {
          window.history.replaceState(null, '', '#architecture');
        }
        return;
      }
      if (attempts < maxAttempts) {
        attempts += 1;
        window.requestAnimationFrame(tryScroll);
      }
    };

    tryScroll();
  };

  return (
    <section className="relative flex min-h-screen items-center overflow-hidden bg-theme-background text-theme-text">
      <div className="hero-grid-pattern" aria-hidden="true" />
      <div className="hero-orb hero-orb-one" aria-hidden="true" />
      <div className="hero-orb hero-orb-two" aria-hidden="true" />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-6 py-24 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:px-12">
        {/* Left column: badge, display headline, lede, CTAs */}
        <div className="flex flex-col items-start">
          <p className="inline-flex items-center gap-2 rounded-full border border-theme-primary/20 bg-theme-primary/10 px-4 py-1.5 text-sm font-semibold uppercase tracking-wider text-theme-primary">
            <span
              className="hero-status-dot inline-block h-1.5 w-1.5 rounded-full bg-theme-primary"
              aria-hidden="true"
            />
            Elite Serverless Engineering
          </p>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-theme-text sm:text-5xl">
            Celestium
          </h1>

          <p className="mt-3 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight text-theme-text sm:text-5xl md:text-6xl">
            Designing <span className="hero-display-accent">resilient</span>{' '}
            cloud architectures.
          </p>

          <p className="mt-6 max-w-xl text-base leading-7 text-theme-text-muted sm:text-lg md:text-xl">
            From first commit to production — scalable, cost-efficient
            serverless platforms engineered for reliability and built to last.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={scrollToArchitecture}>
              Explore Architecture <span aria-hidden="true">→</span>
            </Button>
            <a
              href="/blog"
              className="inline-flex h-12 items-center justify-center rounded-md border border-theme-border bg-transparent px-6 text-base font-medium text-theme-text transition-colors duration-150 hover:bg-theme-surface-alt focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background"
            >
              Read the Blog
            </a>
          </div>

          {/* Credibility stats */}
          <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dd className="text-2xl font-bold tracking-tight text-theme-primary">16</dd>
              <dt className="text-sm text-theme-text-muted">Concurrent agents</dt>
            </div>
            <div>
              <dd className="text-2xl font-bold tracking-tight text-theme-primary">4M+</dd>
              <dt className="text-sm text-theme-text-muted">Context tokens</dt>
            </div>
            <div>
              <dd className="text-2xl font-bold tracking-tight text-theme-primary">99.9%</dd>
              <dt className="text-sm text-theme-text-muted">Uptime</dt>
            </div>
          </dl>
        </div>

        {/* Right column: floating architecture card (visual anchor) */}
        <div className="hidden lg:block" aria-hidden="true">
          <div className="hero-arch-card rounded-2xl border border-theme-border-light bg-theme-surface p-6 shadow-2xl shadow-theme-text/10">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <span className="font-mono text-xs text-theme-text-muted">
                architecture.ts
              </span>
            </div>
            <ul className="space-y-2.5">
              {architectureNodes.map((node) => (
                <li
                  key={node.label}
                  className="flex items-center gap-3 rounded-lg border border-theme-border-light bg-theme-background-alt px-3.5 py-2.5 text-sm font-medium text-theme-text"
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-md text-xs font-bold ${toneClasses[node.tone]}`}
                  >
                    {node.icon}
                  </span>
                  {node.label}
                  <span className="ml-auto font-mono text-xs text-theme-text-muted">
                    {node.meta}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}