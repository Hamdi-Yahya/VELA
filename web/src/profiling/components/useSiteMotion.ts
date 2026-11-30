import { useEffect } from 'react';

export function useSiteMotion(routeKey: string) {
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let dispose = () => {};

    const start = () => {
      dispose();
      const animations: Animation[] = [];
      const hero = document.querySelector<HTMLElement>('.vela-site .new-hero');
      const observers: IntersectionObserver[] = [];

      const end = () => {
        observers.forEach((observer) => observer.disconnect());
        animations.forEach((animation) => animation.cancel());
        if (hero) hero.dataset.heroActive = 'false';
      };

      dispose = end;
      if (media.matches || !('IntersectionObserver' in window)) return;

      if (hero) {
        let inView = false;
        const update = () => {
          hero.dataset.heroActive = String(inView && !document.hidden);
        };
        const observer = new IntersectionObserver((entries) => {
          inView = entries[0]?.isIntersecting ?? false;
          update();
        });
        observer.observe(hero);
        observers.push(observer);
        document.addEventListener('visibilitychange', update);
        dispose = () => {
          end();
          document.removeEventListener('visibilitychange', update);
        };
      }

      const heroTargets = document.querySelectorAll<HTMLElement>(
        '.vela-site .new-hero h1, .vela-site .hero-lead, .vela-site .hero-actions, .vela-site .hero-product-stage'
      );
      heroTargets.forEach((target, index) => {
        animations.push(
          target.animate(
            [
              { opacity: 0.15, transform: `translateY(${index === 3 ? 24 : 14}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            {
              duration: index === 3 ? 780 : 580,
              delay: index * 70,
              easing: 'cubic-bezier(.16,1,.3,1)',
              fill: 'backwards',
            }
          )
        );
      });

      const targets = document.querySelectorAll<HTMLElement>(
        '.vela-site .section-heading, .vela-site .flow-strip-inner, .vela-site .module-card, .vela-site .all-features, .vela-site .node-pipeline-motion-banner, .vela-site .workflow-layout, .vela-site .preview-theater, .vela-site .addons-category-strip, .vela-site .addons-empty-state, .vela-site .addons-catalog-grid, .vela-site .download-card, .vela-site .requirements-section-new, .vela-site .installation-step-card, .vela-site .faq-list details, .vela-site .repository-panel, .vela-site .team-card, .vela-site .principle-list > div, .vela-site .thanks-section, .vela-site .team-invitation, .vela-site .footer-main > div'
      );

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target as HTMLElement;
            if (!target.dataset.motionPlayed) {
              target.dataset.motionPlayed = 'true';
              let delay = 0;
              const parent = target.parentElement;
              if (
                parent &&
                (parent.classList.contains('module-grid') ||
                  parent.classList.contains('installation-steps-grid') ||
                  parent.classList.contains('team-grid') ||
                  parent.classList.contains('principle-list') ||
                  parent.classList.contains('feature-directory') ||
                  parent.classList.contains('faq-list') ||
                  parent.classList.contains('footer-main'))
              ) {
                const siblings = Array.from(parent.children);
                const index = siblings.indexOf(target);
                if (index > 0) delay = Math.min(index * 65, 320);
              }

              animations.push(
                target.animate(
                  [
                    { opacity: 0.15, transform: 'translateY(22px) scale(0.985)' },
                    { opacity: 1, transform: 'translateY(0) scale(1)' },
                  ],
                  {
                    duration: 620,
                    delay,
                    easing: 'cubic-bezier(.16,1,.3,1)',
                    fill: 'both',
                  }
                )
              );
            }
            observer.unobserve(target);
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
      );

      targets.forEach((target) => observer.observe(target));
      observers.push(observer);
    };

    start();
    media.addEventListener('change', start);
    return () => {
      dispose();
      media.removeEventListener('change', start);
    };
  }, [routeKey]);
}
