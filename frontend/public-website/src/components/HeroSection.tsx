import { Button } from './ui';
import './HeroSection.css';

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
    <section className="relative flex min-h-screen overflow-hidden bg-theme-background text-theme-text">
      <div className="hero-grid-pattern" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-center px-6 py-24 text-center sm:px-8 lg:px-12">
        <p className="mb-4 rounded-full border border-theme-primary/20 bg-theme-primary/10 px-4 py-2 text-sm font-medium tracking-wide text-theme-text-muted sm:text-base">
          Elite Serverless Engineering
        </p>

        <h1 className="max-w-5xl text-5xl font-bold tracking-tight text-theme-text sm:text-6xl md:text-7xl lg:text-8xl">
          Celestium
        </h1>

        <p className="mt-6 max-w-2xl text-base leading-7 text-theme-text-muted sm:text-lg md:text-xl">
          Designing resilient, scalable, and cost-efficient cloud architectures
          for modern serverless platforms.
        </p>

        <div className="mt-10">
          <Button
            size="lg"
            onClick={scrollToArchitecture}
          >
            Explore Architecture
          </Button>
        </div>
      </div>
    </section>
  );
}
