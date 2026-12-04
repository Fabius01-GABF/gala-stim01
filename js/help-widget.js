/**
 * Widget d'aide flottant discret (« Ta question ») avec suggestions issues de la FAQ
 * et repli direct vers WhatsApp ou téléphone.
 */

import SITE_CONFIG from '../config.js';
import { escapeHtml } from './content-loader.js';
import { createDialogController } from './components.js';
import { getIconSvg } from './icons.js';

/**
 * Initialise le widget d'aide sur la page courante.
 * @param {object} content
 */
export function initHelpWidget(content) {
  if (document.getElementById('help-widget-fab')) return;

  const aide = content?.aideWidget || {};
  const faqItems = content?.faq?.items || [];
  const waNum = content?.evenement?.contact?.whatsapp || SITE_CONFIG.contact.whatsappNumber;
  const telHref = content?.evenement?.contact?.telephoneHref || SITE_CONFIG.contact.phoneHref;
  const telDisplay = content?.evenement?.contact?.telephone || SITE_CONFIG.contact.phoneDisplay;

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'help-widget-fab';
  fab.className = 'help-fab';
  fab.setAttribute('aria-haspopup', 'dialog');
  fab.setAttribute('aria-controls', 'help-widget-backdrop');
  fab.innerHTML = `${getIconSvg('info')}<span>${escapeHtml(aide.bouton || 'Aide')}</span>`;

  const backdrop = document.createElement('div');
  backdrop.id = 'help-widget-backdrop';
  backdrop.className = 'dialog-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'help-widget-title');
  backdrop.hidden = true;

  backdrop.innerHTML = `
    <div class="dialog">
      <div class="dialog__header">
        <h2 class="dialog__title" id="help-widget-title">${escapeHtml(aide.titre || 'Une question sur le gala ?')}</h2>
        <button type="button" class="dialog__close" data-dialog-close aria-label="Fermer l’aide">
          ${getIconSvg('close')}
        </button>
      </div>
      <div class="dialog__body">
        <div class="field">
          <label class="field__label" for="help-question-input">${escapeHtml(aide.labelChamp || 'Ta question')}</label>
          <input
            id="help-question-input"
            class="input"
            type="search"
            placeholder="${escapeHtml(aide.placeholder || 'Ex. Mobile Money, tenue, lieu…')}"
          />
        </div>
        <div class="help-results" id="help-widget-results" aria-live="polite"></div>
      </div>
      <div class="dialog__footer">
        <a class="btn btn--ghost" href="${escapeHtml(telHref)}">${escapeHtml(telDisplay)}</a>
        <a
          class="btn btn--primary"
          id="help-widget-wa"
          href="https://wa.me/${encodeURIComponent(waNum)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          ${escapeHtml(aide.boutonWhatsapp || 'Poser ma question sur WhatsApp')}
        </a>
      </div>
    </div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(backdrop);

  const dialog = createDialogController(backdrop);
  const inputEl = backdrop.querySelector('#help-question-input');
  const resultsEl = backdrop.querySelector('#help-widget-results');
  const waEl = backdrop.querySelector('#help-widget-wa');

  function renderSuggestions(query) {
    const q = String(query || '').trim().toLowerCase();
    const matches = q
      ? faqItems.filter(
          (item) =>
            item.question.toLowerCase().includes(q) ||
            item.reponse.toLowerCase().includes(q) ||
            (item.theme || '').toLowerCase().includes(q)
        )
      : faqItems.slice(0, 3);

    if (waEl) {
      const prefill = q
        ? `Bonjour le comité du Gala des STIM, voici ma question : ${query.trim()}`
        : 'Bonjour le comité du Gala des STIM, j’ai une question.';
      waEl.href = `https://wa.me/${encodeURIComponent(waNum)}?text=${encodeURIComponent(prefill)}`;
    }

    if (!resultsEl) return;
    if (!matches.length) {
      resultsEl.innerHTML = `<p class="text-muted" style="margin: 0;">${escapeHtml(aide.aucuneReponse || 'Aucune réponse trouvée. Utilise WhatsApp ci-dessous.')}</p>`;
      return;
    }

    resultsEl.innerHTML = matches
      .slice(0, 4)
      .map(
        (m) => `
        <article class="help-result-item">
          <h3 class="help-result-item__q">${escapeHtml(m.question)}</h3>
          <p class="help-result-item__a">${escapeHtml(m.reponse)}</p>
        </article>
      `
      )
      .join('');
  }

  renderSuggestions('');
  inputEl?.addEventListener('input', () => renderSuggestions(inputEl.value));
  fab.addEventListener('click', () => {
    renderSuggestions(inputEl?.value || '');
    dialog.open(fab);
  });
}
