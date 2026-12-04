/**
 * Composants d'interface réutilisables et accessibles (WCAG 2.2 AA).
 */

import SITE_CONFIG from '../config.js';
import { escapeHtml, formatPriceXof } from './content-loader.js';
import { getIconSvg } from './icons.js';

let uidCounter = 0;
function nextUid(prefix) {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

/**
 * Retourne une étiquette de statut HTML échappée.
 * @param {'a_venir'|'bientot'|'confirme'|'termine'} statut
 * @param {object} content
 * @param {string} [customLabel]
 * @returns {string}
 */
export function renderStatusTag(statut, content, customLabel = '') {
  const safeStatus = ['a_venir', 'bientot', 'confirme', 'termine'].includes(statut)
    ? statut
    : 'a_venir';
  const label = customLabel || content?.etats?.[safeStatus]?.badge || 'À venir';
  return `<span class="tag tag--${escapeHtml(safeStatus)}"><span class="tag__dot" aria-hidden="true"></span>${escapeHtml(label)}</span>`;
}

/**
 * Rend le badge circulaire de date à texte en couronne fidèle à l'affiche.
 * @param {HTMLElement} container
 * @param {object} evenement
 */
export function renderDateBadge(container, evenement) {
  if (!container || !evenement) return;
  const pathId = nextUid('date-crown');
  const crownText = `${evenement.badgeCouronne || 'GALA DE CONFRATERNITÉ DES STIM ÉDITION 1.0'} · `;
  const month = evenement.badgeMois || 'DEC.';
  const day = evenement.badgeJour || '19';
  const year = evenement.badgeAnnee || '2026';
  const ariaLabel = evenement.dateAffichage || 'Samedi 19 décembre 2026';

  container.innerHTML = `
    <div class="date-badge" role="img" aria-label="${escapeHtml(ariaLabel)}">
      <svg class="date-badge__pointer" viewBox="0 0 14 16" fill="currentColor" aria-hidden="true">
        <polygon points="0,1 14,8 0,15" />
      </svg>
      <div class="date-badge__ring">
        <svg class="date-badge__svg" viewBox="0 0 148 148" aria-hidden="true">
          <defs>
            <path id="${pathId}" d="M 74, 74 m -58, 0 a 58,58 0 1,1 116,0 a 58,58 0 1,1 -116,0" />
          </defs>
          <circle cx="74" cy="74" r="46" fill="none" stroke="rgba(245, 166, 35, 0.35)" stroke-width="1" />
          <text class="date-badge__crown-text">
            <textPath href="#${pathId}" startOffset="0%" textLength="354">${escapeHtml(crownText)}</textPath>
          </text>
        </svg>
        <div class="date-badge__center" aria-hidden="true">
          <span class="date-badge__month">${escapeHtml(month)}</span>
          <span class="date-badge__day">${escapeHtml(day)}</span>
          <span class="date-badge__year">${escapeHtml(year)}</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Construit le HTML d'une carte ticket complète à encoches et perforation.
 * @param {object} pass
 * @param {object} content
 * @param {object} [options]
 * @returns {string}
 */
export function buildTicketHtml(pass, content, options = {}) {
  const variant = ['simple', 'binome', 'groupe'].includes(pass.couleur) ? pass.couleur : 'simple';
  const priceText = pass.prixFormate || formatPriceXof(pass.prix, content?.billetterie?.devise);
  const inclusions = Array.isArray(pass.inclusions) ? pass.inclusions : [];
  const ctaLabel = options.ctaLabel || `Choisir ${pass.nom}`;
  const href = options.href || `billetterie.html?pass=${encodeURIComponent(pass.id)}`;
  const useButton = Boolean(options.useButton);

  const inclusionsHtml = inclusions
    .map(
      (item) => `
      <li>
        ${getIconSvg('check')}
        <span>${escapeHtml(item)}</span>
      </li>`
    )
    .join('');

  const actionHtml = useButton
    ? `<button type="button" class="btn btn--primary btn--full" data-ticket-select="${escapeHtml(pass.id)}">${escapeHtml(ctaLabel)}</button>`
    : `<a class="btn btn--primary btn--full" href="${escapeHtml(href)}">${escapeHtml(ctaLabel)}</a>`;

  const artwork = pass.visuelFlottant || pass.visuel || '';
  const stageHtml = artwork
    ? `<div class="ticket__stage">
         <img class="ticket__artwork" src="${escapeHtml(artwork)}" alt="Visuel ${escapeHtml(pass.nom)}" loading="lazy" width="220" height="280" />
       </div>`
    : '';

  return `
    <article class="ticket ticket--${escapeHtml(variant)}" data-pass-id="${escapeHtml(pass.id)}">
      <header class="ticket__band">
        <span class="ticket__code">${escapeHtml(pass.codeAffiche || pass.nom)}</span>
        <span class="ticket__status">${escapeHtml(pass.disponibiliteLabel || 'Disponible')}</span>
      </header>
      ${stageHtml}
      <div class="ticket__top">
        <h3 class="ticket__name">${escapeHtml(pass.nom)}</h3>
        <div class="ticket__price">${escapeHtml(priceText)}</div>
        <div class="ticket__meta">${escapeHtml(pass.personnesLabel || '')} · ${escapeHtml(pass.publicVise || '')}</div>
      </div>
      <div class="ticket__perforation" aria-hidden="true">
        <div class="ticket__perforation-line"></div>
      </div>
      <div class="ticket__bottom">
        <ul class="list-reset ticket__inclusions">
          ${inclusionsHtml}
        </ul>
        <div class="ticket__action">
          ${actionHtml}
        </div>
      </div>
    </article>
  `;
}

/**
 * Rend un accordéon accessible depuis une liste d'éléments { id, question, reponse, theme? }.
 * @param {HTMLElement} container
 * @param {Array<object>} items
 */
export function renderAccordion(container, items = []) {
  if (!container) return;
  if (!items.length) {
    container.innerHTML = '';
    return;
  }

  const baseId = nextUid('acc');
  container.classList.add('accordion');
  container.innerHTML = items
    .map((item, idx) => {
      const triggerId = `${baseId}-trigger-${idx}`;
      const panelId = `${baseId}-panel-${idx}`;
      const isOpen = idx === 0;
      return `
        <div class="accordion__item${isOpen ? ' is-open' : ''}">
          <h3 class="accordion__heading">
            <button
              type="button"
              id="${triggerId}"
              class="accordion__trigger"
              aria-expanded="${isOpen ? 'true' : 'false'}"
              aria-controls="${panelId}"
            >
              <span>${escapeHtml(item.question)}</span>
              ${getIconSvg('chevronDown', 'accordion__icon')}
            </button>
          </h3>
          <div
            id="${panelId}"
            class="accordion__panel"
            role="region"
            aria-labelledby="${triggerId}"
            ${isOpen ? '' : 'hidden'}
          >
            <p>${escapeHtml(item.reponse)}</p>
          </div>
        </div>
      `;
    })
    .join('');

  container.addEventListener('click', (event) => {
    const trigger = event.target.closest('.accordion__trigger');
    if (!trigger || !container.contains(trigger)) return;
    const itemEl = trigger.closest('.accordion__item');
    const panelId = trigger.getAttribute('aria-controls');
    const panelEl = panelId ? document.getElementById(panelId) : null;
    if (!itemEl || !panelEl) return;

    const expanded = trigger.getAttribute('aria-expanded') === 'true';
    trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
    panelEl.hidden = expanded;
    itemEl.classList.toggle('is-open', !expanded);
  });
}

/**
 * Contrôleur de dialogue modal accessible avec piège de focus et touche Échap.
 * @param {HTMLElement} backdropEl
 */
export function createDialogController(backdropEl) {
  if (!backdropEl) return null;

  const dialogEl = backdropEl.querySelector('.dialog');
  let lastFocusedElement = null;

  function getFocusableElements() {
    if (!dialogEl) return [];
    return Array.from(
      dialogEl.querySelectorAll(
        'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hasAttribute('hidden') && el.offsetParent !== null);
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = getFocusableElements();
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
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

  function open(triggerEl = null) {
    lastFocusedElement = triggerEl || document.activeElement;
    backdropEl.hidden = false;
    requestAnimationFrame(() => {
      backdropEl.classList.add('is-open');
    });
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeydown);

    const focusable = getFocusableElements();
    if (focusable.length) {
      focusable[0].focus();
    } else if (dialogEl) {
      dialogEl.setAttribute('tabindex', '-1');
      dialogEl.focus();
    }
  }

  function close() {
    backdropEl.classList.remove('is-open');
    backdropEl.hidden = true;
    document.body.style.overflow = '';
    document.removeEventListener('keydown', handleKeydown);
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
  }

  backdropEl.addEventListener('click', (event) => {
    if (event.target === backdropEl || event.target.closest('[data-dialog-close]')) {
      close();
    }
  });

  return { open, close };
}

/**
 * Initialise la validation en français, le champ piège anti-spam et la soumission
 * configurable via config.js pour un formulaire donné.
 * @param {HTMLFormElement} formEl
 * @param {object} options
 * @param {object} options.content
 * @param {string} [options.endpoint='']
 * @param {Function} [options.onSuccess]
 */
export function initValidatedForm(formEl, options = {}) {
  if (!formEl) return;
  const { content = {}, endpoint = '', onSuccess = null } = options;
  const validationMessages = content?.messagesUi?.validation || {};
  const statusEl = formEl.querySelector('[data-form-status]');

  function showStatus(type, message) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.className = `notice ${type === 'error' ? 'notice--error' : type === 'success' ? 'notice--success' : ''}`.trim();
    const iconName = type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info';
    statusEl.innerHTML = `${getIconSvg(iconName)}<span>${escapeHtml(message)}</span>`;
  }

  function validateField(input) {
    const field = input.closest('.field') || input.parentElement;
    const errorEl = field ? field.querySelector('.field__error') : null;
    const value = input.value.trim();
    let errorMsg = '';

    if (input.type === 'checkbox') {
      if (input.required && !input.checked) {
        errorMsg = validationMessages.consentementRequis || 'Ce consentement est requis.';
      }
    } else if (input.required && !value) {
      errorMsg = validationMessages.requis || 'Ce champ est obligatoire.';
    } else if (value) {
      const kind = input.getAttribute('data-validate') || input.type;
      if (kind === 'email') {
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
        if (!emailOk) {
          errorMsg = validationMessages.emailInvalide || 'Saisissez une adresse e-mail valide.';
        }
      } else if (kind === 'tel') {
        const telOk = /^\+?[0-9\s().-]{8,20}$/.test(value);
        if (!telOk) {
          errorMsg = validationMessages.telephoneInvalide || 'Saisissez un numéro de téléphone valide.';
        }
      } else if (kind === 'contact') {
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
        const telOk = /^\+?[0-9\s().-]{8,20}$/.test(value);
        if (!emailOk && !telOk) {
          errorMsg =
            validationMessages.contactInvalide ||
            'Saisissez une adresse e-mail ou un numéro de téléphone valide.';
        }
      }
    }

    input.setAttribute('aria-invalid', errorMsg ? 'true' : 'false');
    if (errorEl) {
      errorEl.textContent = errorMsg;
    }
    return !errorMsg;
  }

  const inputs = Array.from(formEl.querySelectorAll('input, select, textarea')).filter(
    (el) => !el.closest('.field--trap')
  );

  inputs.forEach((input) => {
    input.addEventListener('blur', () => validateField(input));
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        validateField(input);
      }
    });
  });

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Vérification du champ piège anti-spam
    const trapInput = formEl.querySelector(`[name="${SITE_CONFIG.forms.honeypotFieldName}"]`);
    if (trapInput && trapInput.value.trim() !== '') {
      showStatus(
        'success',
        content?.messagesUi?.formulaireSucces || 'Merci : votre demande a bien été enregistrée.'
      );
      formEl.reset();
      return;
    }

    let firstInvalid = null;
    let allValid = true;
    inputs.forEach((input) => {
      const ok = validateField(input);
      if (!ok) {
        allValid = false;
        if (!firstInvalid) firstInvalid = input;
      }
    });

    if (!allValid) {
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const submitBtn = formEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const formData = new FormData(formEl);
      formData.delete(SITE_CONFIG.forms.honeypotFieldName);
      const payload = Object.fromEntries(formData.entries());

      if (SITE_CONFIG.forms.mode === 'webhook' && endpoint) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), SITE_CONFIG.forms.timeoutMs);
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        showStatus(
          'success',
          content?.messagesUi?.formulaireSucces || 'Merci : votre demande a bien été enregistrée.'
        );
      } else {
        showStatus(
          'info',
          content?.messagesUi?.formulaireSimulation ||
            'Mode simulation actif : demande validée localement.'
        );
      }

      formEl.reset();
      inputs.forEach((el) => el.setAttribute('aria-invalid', 'false'));
      if (typeof onSuccess === 'function') onSuccess(payload);
    } catch {
      showStatus(
        'error',
        content?.messagesUi?.formulaireErreur ||
          'Une erreur est survenue. Contactez le +229 01 62 38 24 49.'
      );
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
