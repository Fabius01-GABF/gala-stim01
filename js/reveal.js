const REVEAL_SELECTOR = [
  '.section-header',
  '.card',
  '.ticket',
  '.step-item',
  '.type-specimen',
  '.digital-ticket',
  '.manifesto-box',
  '.final-call',
  '.poster-frame',
  '.venue-frame',
].join(', ');

/**
 * Active les animations d'apparition au défilement (fondu + décalage 12 px).
 * Désactivé automatiquement si prefers-reduced-motion est actif.
 */
export function initScrollReveal() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.documentElement.classList.add('has-reveal');

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '120px 0px 120px 0px', threshold: 0.01 }
  );

  function scan(root = document) {
    const targets = root.querySelectorAll(REVEAL_SELECTOR);
    targets.forEach((el, idx) => {
      if (el.closest('.dialog, .ft-root, .mobile-menu, .hero')) return;
      if (el.classList.contains('reveal-item')) return;
      el.classList.add('reveal-item');
      el.style.setProperty('--reveal-delay', `${(idx % 4) * 55}ms`);

      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 120 && rect.bottom > -120) {
        el.classList.add('is-revealed');
      } else {
        observer.observe(el);
      }
    });
  }

  scan(document);

  const mainEl = document.getElementById('contenu');
  if (mainEl && 'MutationObserver' in window) {
    const mut = new MutationObserver(() => scan(mainEl));
    mut.observe(mainEl, { childList: true, subtree: true });
  }
}
