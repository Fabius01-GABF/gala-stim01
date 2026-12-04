/**
 * Script de la page guide-composants.html (livrable Phase 1).
 * Alimente chaque démonstration de composant depuis content.json.
 */

import SITE_CONFIG from '../config.js';
import { loadContent, escapeHtml } from './content-loader.js';
import { initPageLayout } from './layout.js';
import {
  renderDateBadge,
  renderStatusTag,
  buildTicketHtml,
  renderAccordion,
  createDialogController,
  initValidatedForm,
} from './components.js';
import { getIconSvg } from './icons.js';

async function initGuidePage() {
  const errorBox = document.getElementById('content-load-error');
  try {
    const content = await loadContent('content.json');

    initPageLayout(content, {
      activeId: '',
      pageTitle: content?.guideComposants?.titre || 'Guide des composants',
      transparentHeader: false,
      showBreadcrumb: true,
    });

    renderPalette(content);
    renderCardsDemo(content);
    renderTicketsDemo(content);
    renderDateBadgesDemo(content);
    renderFaqAccordionDemo(content);
    setupDialogDemo(content);
    setupFormDemo(content);
  } catch {
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent =
        'Impossible de charger content.json. Ouvrez le site via un serveur HTTP statique.';
    }
  }
}

function renderPalette(content) {
  const grid = document.getElementById('guide-palette-grid');
  if (!grid) return;
  const couleurs = content?.guideComposants?.couleurs || [];
  grid.innerHTML = couleurs
    .map(
      (c) => `
      <article class="swatch-card">
        <div class="swatch-card__color" style="background-color: ${escapeHtml(c.hex)};"></div>
        <div class="swatch-card__meta">
          <span class="swatch-card__name">${escapeHtml(c.nom)}</span>
          <span class="swatch-card__code">${escapeHtml(c.variable)} · ${escapeHtml(c.hex)}</span>
          <span class="swatch-card__usage">${escapeHtml(c.usage)}</span>
        </div>
      </article>
    `
    )
    .join('');
}

function renderCardsDemo(content) {
  const container = document.getElementById('guide-cards-demo');
  if (!container) return;

  const lieu = content?.evenement?.lieu || {};
  const dress = content?.evenement?.dressCode || {};
  const programme = content?.programme || {};
  const comite = content?.comite || {};

  container.innerHTML = `
    <article class="card card--interactive">
      <div class="card__header">
        <span class="card__icon">${getIconSvg('sparkles')}</span>
        ${renderStatusTag(dress.statut || 'confirme', content)}
      </div>
      <h3 class="card__title">${escapeHtml(dress.titre || 'Dress code : traditionnel')}</h3>
      <p class="card__body">${escapeHtml(dress.resume || '')}</p>
      <div class="card__footer">
        <a class="btn btn--secondary btn--sm" href="dress-code.html">Consulter le guide</a>
      </div>
    </article>

    <article class="card card--featured">
      <div class="card__header">
        <span class="card__icon">${getIconSvg('calendar')}</span>
        ${renderStatusTag(programme.statut || 'a_venir', content)}
      </div>
      <h3 class="card__title">${escapeHtml(programme.carteAttenteTitre || 'Programme en cours de finalisation')}</h3>
      <p class="card__body">${escapeHtml(programme.carteAttenteTexte || '')}</p>
      <div class="card__footer">
        <a class="btn btn--ghost btn--sm" href="#guide-formulaire">Être alerté</a>
      </div>
    </article>

    <article class="card card--a-venir">
      <div class="card__header">
        <span class="card__icon">${getIconSvg('map-pin')}</span>
        ${renderStatusTag(lieu.statut || 'a_venir', content)}
      </div>
      <h3 class="card__title">
        <span class="script-accent text-gold">${escapeHtml(lieu.valeur || 'Lieu à venir')}</span>
      </h3>
      <p class="card__body">${escapeHtml(lieu.texteCourt || '')}</p>
      <div class="card__footer">
        <span class="tag tag--or">${escapeHtml(comite.etatVideTitre || 'Liste bientôt publiée')}</span>
      </div>
    </article>
  `;
}

function renderTicketsDemo(content) {
  const grid = document.getElementById('guide-tickets-grid');
  if (!grid) return;
  const passes = content?.billetterie?.passes || [];
  grid.innerHTML = passes.map((pass) => buildTicketHtml(pass, content)).join('');
}

function renderDateBadgesDemo(content) {
  const slot = document.getElementById('guide-date-badge-slot');
  if (!slot) return;
  renderDateBadge(slot, content?.evenement);
}

function renderFaqAccordionDemo(content) {
  const slot = document.getElementById('guide-accordion-slot');
  if (!slot) return;
  const items = (content?.faq?.items || []).slice(0, 3);
  renderAccordion(slot, items);
}

function setupDialogDemo(content) {
  const openBtn = document.getElementById('guide-dialog-open');
  const backdrop = document.getElementById('guide-dialog-backdrop');
  if (!openBtn || !backdrop) return;

  const demo = content?.guideComposants?.demoDialogue || {};
  const titleEl = backdrop.querySelector('#guide-dialog-title');
  const bodyEl = backdrop.querySelector('#guide-dialog-body');
  const confirmEl = backdrop.querySelector('#guide-dialog-confirm');
  const cancelEl = backdrop.querySelector('#guide-dialog-cancel');

  if (titleEl && demo.titre) titleEl.textContent = demo.titre;
  if (bodyEl && demo.corps) bodyEl.textContent = demo.corps;
  if (confirmEl && demo.actionConfirmer) confirmEl.textContent = demo.actionConfirmer;
  if (cancelEl && demo.actionFermer) cancelEl.textContent = demo.actionFermer;
  if (demo.boutonOuvrir) openBtn.textContent = demo.boutonOuvrir;

  const dialog = createDialogController(backdrop);
  openBtn.addEventListener('click', () => dialog.open(openBtn));
}

function setupFormDemo(content) {
  const form = document.getElementById('guide-alert-form');
  if (!form) return;
  const trapInput = form.querySelector('.field--trap input');
  if (trapInput) {
    trapInput.name = SITE_CONFIG.forms.honeypotFieldName;
  }
  initValidatedForm(form, {
    content,
    endpoint: SITE_CONFIG.forms.alertEndpoint,
  });
}

initGuidePage();
