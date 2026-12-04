import { escapeHtml, formatPriceXof } from './content-loader.js';
import { getIconSvg } from './icons.js';

function isBilletteriePage() {
  const path = window.location.pathname.toLowerCase();
  return path.endsWith('/billetterie.html') || path.endsWith('billetterie.html');
}

function getPassArtwork(pass) {
  return pass.visuelFlottant || pass.visuel || 'assets/webp/ticket-solo.webp';
}

function buildFloatingRows(passes, content) {
  const actionLabel = content?.ticketsFlottants?.actionChoisir || 'Choisir';
  const devise = content?.billetterie?.devise || 'F CFA';

  return passes
    .map((pass) => {
      const color = ['simple', 'binome', 'groupe'].includes(pass.couleur) ? pass.couleur : 'simple';
      const price = pass.prixFormate || formatPriceXof(pass.prix, devise);
      const href = `billetterie.html?pass=${encodeURIComponent(pass.id)}`;
      const fullAria = `${actionLabel} ${pass.nom} — ${price} (${pass.personnesLabel || ''})`;
      const art = getPassArtwork(pass);

      return `
        <div class="ft-ticket-row ft-ticket-row--${escapeHtml(color)}">
          <div class="ft-ticket-row__left">
            <img class="ft-ticket-row__thumb" src="${escapeHtml(art)}" alt="${escapeHtml(pass.nom)}" width="42" height="54" loading="lazy" />
            <div>
              <span class="ft-ticket-row__name">${escapeHtml(pass.nom)}</span>
              <span class="ft-ticket-row__price">${escapeHtml(price)} · ${escapeHtml(pass.personnesLabel || '')}</span>
            </div>
          </div>
          <span class="ft-ticket-row__perf" aria-hidden="true"></span>
          <a class="btn btn--primary btn--sm" href="${escapeHtml(href)}" aria-label="${escapeHtml(fullAria)}">
            ${escapeHtml(actionLabel)}
          </a>
        </div>
      `;
    })
    .join('');
}

/**
 * Initialise le panneau flottant des trois tickets sur ordinateur et mobile.
 * @param {object} content
 * @param {object} [options]
 */
export function initFloatingTickets(content, options = {}) {
  if (options.hideFloatingTickets || isBilletteriePage()) {
    return;
  }

  const passes = Array.isArray(content?.billetterie?.passes) ? content.billetterie.passes : [];
  if (!passes.length) return;

  const ft = content?.ticketsFlottants || {};
  const pastilleText = ft.pastille || 'Pass à partir de 6 000 F';
  const titleText = ft.titre || 'Les trois pass du gala';
  const subText = ft.sousTitre || 'Sélectionne une formule pour accéder à la billetterie.';
  const mobileText = ft.boutonMobile || 'Pass dès 6 000 F';
  const closeLabel = ft.fermer || 'Fermer la fenêtre des pass';
  const rowsHtml = buildFloatingRows(passes, content);

  const solo = passes.find((p) => p.id === 'simple') || passes[0];
  const binome = passes.find((p) => p.id === 'binome') || passes[1] || passes[0];
  const groupe = passes.find((p) => p.id === 'groupe') || passes[2] || passes[0];

  const existing = document.getElementById('floating-tickets-root');
  if (existing) existing.remove();

  const root = document.createElement('div');
  root.id = 'floating-tickets-root';
  root.className = 'ft-root';
  root.innerHTML = `
    <aside class="ft-desktop" aria-label="Accès rapide aux pass">
      <div class="ft-popover" id="ft-desktop-popover" role="dialog" aria-modal="false" aria-labelledby="ft-desktop-title" hidden>
        <div class="ft-popover__header">
          <div>
            <h2 class="ft-popover__title" id="ft-desktop-title">${escapeHtml(titleText)}</h2>
            <p class="ft-popover__sub">${escapeHtml(subText)}</p>
          </div>
          <button type="button" class="ft-close-btn" id="ft-desktop-close" aria-label="${escapeHtml(closeLabel)}">
            ${getIconSvg('close')}
          </button>
        </div>
        <div class="ft-stack">
          ${rowsHtml}
        </div>
      </div>

      <button
        type="button"
        class="ft-trigger"
        id="ft-desktop-trigger"
        aria-expanded="false"
        aria-controls="ft-desktop-popover"
        aria-label="${escapeHtml(pastilleText)} — Voir les trois formules de pass"
      >
        <span class="ft-art-fan" aria-hidden="true">
          <img class="ft-art-ticket ft-art-ticket--binome" src="${escapeHtml(getPassArtwork(binome))}" alt="" width="64" height="86" />
          <img class="ft-art-ticket ft-art-ticket--simple" src="${escapeHtml(getPassArtwork(solo))}" alt="" width="68" height="90" />
          <img class="ft-art-ticket ft-art-ticket--groupe" src="${escapeHtml(getPassArtwork(groupe))}" alt="" width="64" height="86" />
        </span>
        <span class="ft-trigger__pill">${escapeHtml(pastilleText)}</span>
      </button>
    </aside>

    <div class="ft-mobile-bar" id="ft-mobile-bar">
      <button
        type="button"
        class="ft-mobile-bar__btn"
        id="ft-mobile-open"
        aria-haspopup="dialog"
        aria-expanded="false"
        aria-controls="ft-sheet-backdrop"
      >
        <span class="ft-mobile-bar__info">
          <span class="ft-mini-fan-img" aria-hidden="true">
            <img src="${escapeHtml(getPassArtwork(binome))}" alt="" width="28" height="38" />
            <img src="${escapeHtml(getPassArtwork(solo))}" alt="" width="30" height="40" />
            <img src="${escapeHtml(getPassArtwork(groupe))}" alt="" width="28" height="38" />
          </span>
          <span class="ft-mobile-bar__text">${escapeHtml(mobileText)}</span>
        </span>
        <span class="ft-mobile-bar__cta">${escapeHtml(ft.actionChoisir || 'Choisir')}</span>
      </button>
    </div>

    <div
      class="ft-sheet-backdrop"
      id="ft-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ft-sheet-title"
      hidden
    >
      <div class="ft-sheet" id="ft-mobile-sheet">
        <div class="ft-sheet__handle" aria-hidden="true"></div>
        <div class="ft-sheet__header">
          <div>
            <h2 class="ft-popover__title" id="ft-sheet-title">${escapeHtml(titleText)}</h2>
            <p class="ft-popover__sub">${escapeHtml(subText)}</p>
          </div>
          <button type="button" class="ft-close-btn" id="ft-sheet-close" aria-label="${escapeHtml(closeLabel)}">
            ${getIconSvg('close')}
          </button>
        </div>
        <div class="ft-stack">
          ${rowsHtml}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(root);
  document.body.classList.add('has-floating-tickets');

  setupDesktopPanel(root);
  setupMobileSheet(root);
  setupFormFocusProtection();
}

function setupDesktopPanel(root) {
  const desktopWrap = root.querySelector('.ft-desktop');
  const trigger = root.querySelector('#ft-desktop-trigger');
  const popover = root.querySelector('#ft-desktop-popover');
  const closeBtn = root.querySelector('#ft-desktop-close');
  if (!desktopWrap || !trigger || !popover || !closeBtn) return;

  let pinnedOpen = false;
  let hoverTimer = null;

  function openPanel(pin = false) {
    if (pin) pinnedOpen = true;
    popover.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  }

  function closePanel(restoreFocus = false) {
    pinnedOpen = false;
    popover.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
  }

  trigger.addEventListener('click', () => {
    const isOpen = !popover.hidden && pinnedOpen;
    if (isOpen) {
      closePanel(false);
    } else {
      openPanel(true);
      closeBtn.focus();
    }
  });

  desktopWrap.addEventListener('mouseenter', () => {
    clearTimeout(hoverTimer);
    if (window.matchMedia('(hover: hover)').matches) {
      openPanel(false);
    }
  });

  desktopWrap.addEventListener('mouseleave', () => {
    if (!pinnedOpen) {
      hoverTimer = setTimeout(() => {
        if (!pinnedOpen) closePanel(false);
      }, 180);
    }
  });

  closeBtn.addEventListener('click', () => closePanel(true));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !popover.hidden) {
      closePanel(true);
    }
  });

  document.addEventListener('click', (event) => {
    if (!popover.hidden && !desktopWrap.contains(event.target)) {
      closePanel(false);
    }
  });
}

function setupMobileSheet(root) {
  const openBtn = root.querySelector('#ft-mobile-open');
  const backdrop = root.querySelector('#ft-sheet-backdrop');
  const sheet = root.querySelector('#ft-mobile-sheet');
  const closeBtn = root.querySelector('#ft-sheet-close');
  if (!openBtn || !backdrop || !sheet || !closeBtn) return;

  let touchStartY = 0;

  function getFocusable() {
    return Array.from(
      sheet.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')
    );
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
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

  function openSheet() {
    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add('is-open'));
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeydown);
    closeBtn.focus();
  }

  function closeSheet() {
    backdrop.classList.remove('is-open');
    backdrop.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKeydown);
    openBtn.focus();
  }

  openBtn.addEventListener('click', openSheet);
  closeBtn.addEventListener('click', closeSheet);

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeSheet();
  });

  sheet.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length === 1) {
        touchStartY = event.touches[0].clientY;
      }
    },
    { passive: true }
  );

  sheet.addEventListener(
    'touchend',
    (event) => {
      if (event.changedTouches.length === 1) {
        const deltaY = event.changedTouches[0].clientY - touchStartY;
        if (deltaY > 64 && sheet.scrollTop <= 0) {
          closeSheet();
        }
      }
    },
    { passive: true }
  );
}

function setupFormFocusProtection() {
  if (window.__stimFormProtectionAttached) return;
  window.__stimFormProtectionAttached = true;

  document.addEventListener('focusin', (event) => {
    if (event.target.matches('input, textarea, select')) {
      document.body.classList.add('is-form-focused');
    }
  });

  document.addEventListener('focusout', () => {
    setTimeout(() => {
      const active = document.activeElement;
      const stillInField = active && active.matches && active.matches('input, textarea, select');
      document.body.classList.toggle('is-form-focused', Boolean(stillInField));
    }, 60);
  });
}
