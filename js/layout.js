/**
 * Gabarit de page partagé : lien d'évitement, en-tête fixe, menu mobile plein écran,
 * fil d'Ariane (pages secondaires) et pied de page.
 */

import SITE_CONFIG from '../config.js';
import { escapeHtml, hydrateBindings } from './content-loader.js';
import { initValidatedForm } from './components.js';
import { initFloatingTickets } from './floating-tickets.js';
import { initHelpWidget } from './help-widget.js';
import { initScrollReveal } from './reveal.js';
import { getIconSvg } from './icons.js';

/**
 * Initialise la structure commune autour de <main id="contenu">.
 * @param {object} content
 * @param {object} [options]
 * @param {string} [options.activeId='']
 * @param {string} [options.pageTitle='']
 * @param {boolean} [options.transparentHeader=false]
 * @param {boolean} [options.showBreadcrumb=true]
 */
export function initPageLayout(content, options = {}) {
  const {
    activeId = '',
    pageTitle = '',
    transparentHeader = false,
    skipPageOffset = false,
    showBreadcrumb = true,
  } = options;

  const meta = content?.meta || {};
  const nav = content?.navigation || {};
  const evt = content?.evenement || {};
  const footerData = content?.piedDePage || {};
  const etablissements = content?.etablissements?.liste || [];

  const liensPrincipaux = Array.isArray(nav.liens) ? nav.liens : [];
  const liensSecondaires = Array.isArray(nav.liensSecondaires) ? nav.liensSecondaires : [];
  const liensLegaux = Array.isArray(nav.liensLegaux) ? nav.liensLegaux : [];

  let skipLink = document.querySelector('.skip-link');
  if (!skipLink) {
    skipLink = document.createElement('a');
    skipLink.className = 'skip-link';
    skipLink.href = '#contenu';
    document.body.prepend(skipLink);
  }
  skipLink.textContent = nav.lienEvitement || 'Aller au contenu';

  let headerSlot = document.getElementById('site-header-slot');
  if (!headerSlot) {
    headerSlot = document.createElement('div');
    headerSlot.id = 'site-header-slot';
    skipLink.insertAdjacentElement('afterend', headerSlot);
  }

  const desktopLinksHtml = liensPrincipaux
    .filter((item) => item.id !== 'accueil')
    .map((item) => {
      const isCurrent = item.id === activeId ? ' aria-current="page"' : '';
      return `
        <a class="site-nav__link" href="${escapeHtml(item.href)}"${isCurrent}>
          <span class="site-nav__num">${escapeHtml(item.numero)}</span>
          <span>${escapeHtml(item.label)}</span>
        </a>
      `;
    })
    .join('');

  headerSlot.innerHTML = `
    <header class="site-header${transparentHeader ? ' site-header--transparent' : ''}" id="site-header">
      <div class="container site-header__inner">
        <a class="site-brand" href="index.html" aria-label="${escapeHtml(meta.nomOfficiel || 'Accueil')} — ${escapeHtml(meta.edition || 'Édition 1.0')}">
          <span class="site-brand__mark">${escapeHtml(meta.monogramme || 'STIM 1.0')}</span>
          <span class="site-brand__meta">
            <span class="site-brand__title">${escapeHtml(meta.nomOfficiel || 'Gala de Confraternité des STIM')}</span>
            <span class="site-brand__sub">${escapeHtml(nav.rappelBarre || '19 déc. 2026 · Lieu à venir')}</span>
          </span>
        </a>

        <nav class="site-nav" aria-label="Navigation principale">
          ${desktopLinksHtml}
        </nav>

        <div class="site-header__actions">
          <a class="btn btn--primary site-header__cta" href="billetterie.html">
            ${escapeHtml(nav.ctaPrincipal || 'Prendre mon pass')}
          </a>
          <button
            type="button"
            class="menu-toggle"
            id="mobile-menu-open"
            aria-label="${escapeHtml(nav.ouvrirMenu || 'Ouvrir le menu')}"
            aria-expanded="false"
            aria-controls="mobile-menu"
          >
            ${getIconSvg('menu')}
          </button>
        </div>
      </div>
    </header>

    <div class="mobile-menu motif-filigrane" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu principal" hidden>
      <div class="mobile-menu__top">
        <a class="site-brand" href="index.html">
          <span class="site-brand__mark">${escapeHtml(meta.monogramme || 'STIM 1.0')}</span>
          <span class="site-brand__title">${escapeHtml(meta.edition || 'Édition 1.0')}</span>
        </a>
        <button
          type="button"
          class="menu-toggle"
          id="mobile-menu-close"
          aria-label="${escapeHtml(nav.fermerMenu || 'Fermer le menu')}"
        >
          ${getIconSvg('close')}
        </button>
      </div>

      <div class="mobile-menu__rappel">
        <strong>${escapeHtml(evt.dateAffichage || 'Samedi 19 décembre 2026')}</strong> · ${escapeHtml(evt.lieu?.valeur || 'Lieu à venir')}
      </div>

      <nav aria-label="Menu mobile">
        <ul class="list-reset mobile-menu__list">
          ${liensPrincipaux
            .map((item) => {
              const isCurrent = item.id === activeId ? ' aria-current="page"' : '';
              return `
                <li>
                  <a class="mobile-menu__link" href="${escapeHtml(item.href)}"${isCurrent}>
                    <span class="mobile-menu__link-left">
                      <span class="mobile-menu__num">${escapeHtml(item.numero)}</span>
                      <span>${escapeHtml(item.label)}</span>
                    </span>
                    ${getIconSvg('arrowRight')}
                  </a>
                </li>
              `;
            })
            .join('')}
        </ul>
      </nav>

      <div class="mobile-menu__secondary" aria-label="Pages complémentaires">
        ${liensSecondaires
          .map((item) => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`)
          .join('')}
      </div>

      <div class="mobile-menu__footer">
        <a class="btn btn--primary btn--full" href="billetterie.html">
          ${escapeHtml(nav.ctaPrincipal || 'Prendre mon pass')}
        </a>
        <a class="btn btn--ghost btn--full" href="${escapeHtml(evt.contact?.telephoneHref || 'tel:+2290162382449')}">
          ${getIconSvg('phone')}
          <span>${escapeHtml(evt.contact?.telephone || '+229 01 62 38 24 49')}</span>
        </a>
      </div>
    </div>
  `;

  const mainEl = document.getElementById('contenu');
  if (mainEl && !transparentHeader && !skipPageOffset) {
    mainEl.classList.add('page-offset');
  }

  if (mainEl && showBreadcrumb && pageTitle) {
    let breadcrumbEl = document.getElementById('site-breadcrumb');
    if (!breadcrumbEl) {
      breadcrumbEl = document.createElement('nav');
      breadcrumbEl.id = 'site-breadcrumb';
      breadcrumbEl.className = 'breadcrumb';
      breadcrumbEl.setAttribute('aria-label', 'Fil d’Ariane');
      mainEl.prepend(breadcrumbEl);
    }
    breadcrumbEl.innerHTML = `
      <div class="container">
        <ol class="list-reset breadcrumb__list">
          <li><a href="index.html">Accueil</a></li>
          <li class="breadcrumb__sep" aria-hidden="true">/</li>
          <li class="breadcrumb__current" aria-current="page">${escapeHtml(pageTitle)}</li>
        </ol>
      </div>
    `;
  }

  let footerSlot = document.getElementById('site-footer-slot');
  if (!footerSlot) {
    footerSlot = document.createElement('div');
    footerSlot.id = 'site-footer-slot';
    document.body.appendChild(footerSlot);
  }

  const trapName = SITE_CONFIG.forms.honeypotFieldName;
  const schoolsHtml = etablissements
    .map(
      (school) => `
      <a class="school-logo-pill" href="etablissements.html#${escapeHtml(school.id)}" title="${escapeHtml(school.nomComplet)}">
        <img src="${escapeHtml(school.logo)}" alt="Logo ${escapeHtml(school.sigle)}" loading="lazy" width="32" height="32" />
        <span>${escapeHtml(school.sigle)}</span>
      </a>
    `
    )
    .join('');

  footerSlot.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="site-footer__grid">
          <div>
            <a class="site-brand" href="index.html">
              <span class="site-brand__mark">${escapeHtml(meta.monogramme || 'STIM 1.0')}</span>
              <span class="site-brand__meta">
                <span class="site-brand__title">${escapeHtml(meta.nomOfficiel || 'Gala de Confraternité des STIM')}</span>
                <span class="site-brand__sub">${escapeHtml(footerData.mentionEdition || 'Édition 1.0 · Bénin')}</span>
              </span>
            </a>
            <p class="text-muted site-footer__desc">
              ${escapeHtml(footerData.description || '')}
            </p>
            <p class="script-accent text-gold site-footer__signature">
              ${escapeHtml(meta.signature || '')}
            </p>
          </div>

          <div>
            <h2 class="site-footer__title">Navigation</h2>
            <ul class="list-reset site-footer__links">
              ${liensPrincipaux
                .map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`)
                .join('')}
            </ul>
          </div>

          <div>
            <h2 class="site-footer__title">Informations</h2>
            <ul class="list-reset site-footer__links">
              ${liensSecondaires
                .map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`)
                .join('')}
              <li>
                <a href="${escapeHtml(evt.contact?.telephoneHref || 'tel:+2290162382449')}">
                  ${escapeHtml(evt.contact?.telephone || '+229 01 62 38 24 49')}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 class="site-footer__title">${escapeHtml(footerData.alerteTitre || 'Alertes du gala')}</h2>
            <form class="form" id="footer-alert-form" novalidate>
              <div class="field">
                <label class="field__label sr-only" for="footer-alert-contact">E-mail ou numéro WhatsApp</label>
                <input
                  class="input"
                  id="footer-alert-contact"
                  name="contact"
                  type="text"
                  data-validate="contact"
                  required
                  placeholder="${escapeHtml(footerData.alertePlaceholder || 'E-mail ou WhatsApp')}"
                />
                <span class="field__error" aria-live="polite"></span>
              </div>
              <div class="field field--trap" aria-hidden="true">
                <label for="footer-alert-trap">Ne pas remplir</label>
                <input id="footer-alert-trap" name="${escapeHtml(trapName)}" type="text" tabindex="-1" autocomplete="off" />
              </div>
              <button type="submit" class="btn btn--secondary btn--sm">
                ${escapeHtml(footerData.alerteBouton || 'M’alerter')}
              </button>
              <div class="notice" data-form-status role="status" aria-live="polite" hidden></div>
            </form>
          </div>
        </div>

        <div class="site-footer__schools">
          <span class="site-footer__schools-label">${escapeHtml(meta.organisateurs || 'Les Bureaux de Sections Fédérales d’Entités')}</span>
          <div class="site-footer__logos">
            ${schoolsHtml}
          </div>
        </div>

        <div class="site-footer__bottom">
          <div class="site-footer__legal">
            <span>${escapeHtml(meta.nomOfficiel || '')} · ${escapeHtml(meta.edition || '')}</span>
            ${liensLegaux
              .map((item) => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`)
              .join('')}
            ${meta.creditConceptionValide ? `<span>${escapeHtml(meta.creditConception || '')}</span>` : ''}
          </div>
          <a class="btn btn--ghost btn--sm" href="#top" id="back-to-top">
            ${getIconSvg('arrowUp')}
            <span>${escapeHtml(footerData.retourHaut || 'Haut de page')}</span>
          </a>
        </div>
      </div>
    </footer>
  `;

  setupHeaderScroll();
  setupMobileMenu();
  setupBackToTop();

  const footerForm = document.getElementById('footer-alert-form');
  if (footerForm) {
    initValidatedForm(footerForm, {
      content,
      endpoint: SITE_CONFIG.forms.alertEndpoint,
    });
  }

  initFloatingTickets(content, {
    hideFloatingTickets: Boolean(options.hideFloatingTickets),
  });

  if (!options.hideHelpWidget) {
    initHelpWidget(content);
  }

  initScrollReveal();
  hydrateBindings(content);
}

function setupHeaderScroll() {
  const header = document.getElementById('site-header');
  if (!header) return;

  let lastY = window.scrollY;
  let ticking = false;

  function update() {
    const y = window.scrollY;
    const scrolled = y > 40;
    header.classList.toggle('is-scrolled', scrolled);
    header.classList.toggle('site-header--scrolled', scrolled);

    const delta = y - lastY;
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 40;

    if (y <= 80 || delta < -6 || atBottom) {
      header.classList.remove('site-header--hidden');
      document.body.classList.remove('is-scrolling-down');
    } else if (delta > 8 && y > 110) {
      header.classList.add('site-header--hidden');
      document.body.classList.add('is-scrolling-down');
    }

    lastY = y;
    ticking = false;
  }

  update();
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );

  header.addEventListener('focusin', () => {
    header.classList.remove('site-header--hidden');
  });
}

function setupMobileMenu() {
  const openBtn = document.getElementById('mobile-menu-open');
  const closeBtn = document.getElementById('mobile-menu-close');
  const menuEl = document.getElementById('mobile-menu');
  if (!openBtn || !closeBtn || !menuEl) return;

  function getFocusable() {
    return Array.from(
      menuEl.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')
    );
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function openMenu() {
    menuEl.hidden = false;
    requestAnimationFrame(() => menuEl.classList.add('is-open'));
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-mobile-menu-open');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeydown);
    closeBtn.focus();
  }

  function closeMenu() {
    menuEl.classList.remove('is-open');
    menuEl.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-mobile-menu-open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', handleKeydown);
    openBtn.focus();
  }

  openBtn.addEventListener('click', openMenu);
  closeBtn.addEventListener('click', closeMenu);
  menuEl.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      closeMenu();
    }
  });
}

function setupBackToTop() {
  const btn = document.getElementById('back-to-top');
  if (!btn) return;
  btn.addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
