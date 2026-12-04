/**
 * Script d'amorçage Phase 1 pour index.html.
 * Charge content.json, initialise le gabarit partagé et hydrate les informations établies.
 */

import { loadContent, escapeHtml } from './content-loader.js';
import { initPageLayout } from './layout.js';
import { renderDateBadge, buildTicketHtml, renderStatusTag } from './components.js';
import { getIconSvg } from './icons.js';

async function initHomeShell() {
  const errorBox = document.getElementById('content-load-error');
  try {
    const content = await loadContent('content.json');

    initPageLayout(content, {
      activeId: 'accueil',
      pageTitle: '',
      transparentHeader: true,
      showBreadcrumb: false,
    });

    const badgeSlot = document.getElementById('home-date-badge');
    if (badgeSlot) {
      renderDateBadge(badgeSlot, content?.evenement);
    }

    const infosGrid = document.getElementById('home-infos-cles');
    if (infosGrid) {
      const infos = content?.infosCles || [];
      infosGrid.innerHTML = infos
        .map(
          (info) => `
          <article class="card">
            <div class="card__header">
              <span class="card__icon">${getIconSvg(info.icone)}</span>
              <span class="tag tag--or">${escapeHtml(info.titre)}</span>
            </div>
            <h2 class="card__title">${escapeHtml(info.valeur)}</h2>
            <p class="card__body">${escapeHtml(info.mention)}</p>
          </article>
        `
        )
        .join('');
    }

    const passesGrid = document.getElementById('home-passes-grid');
    if (passesGrid) {
      const passes = content?.billetterie?.passes || [];
      passesGrid.innerHTML = passes.map((pass) => buildTicketHtml(pass, content)).join('');
    }

    const statusGrid = document.getElementById('home-statuts-grid');
    if (statusGrid) {
      const lieu = content?.evenement?.lieu || {};
      const programme = content?.programme || {};
      const comite = content?.comite || {};
      const feua = content?.sponsors?.confirmes?.[0] || {};

      statusGrid.innerHTML = `
        <article class="card card--a-venir">
          <div class="card__header">
            <span class="card__icon">${getIconSvg('map-pin')}</span>
            ${renderStatusTag(lieu.statut || 'a_venir', content)}
          </div>
          <h3 class="card__title"><span class="script-accent text-gold">${escapeHtml(lieu.valeur || 'Lieu à venir')}</span></h3>
          <p class="card__body">${escapeHtml(lieu.texteCourt || '')}</p>
        </article>
        <article class="card card--a-venir">
          <div class="card__header">
            <span class="card__icon">${getIconSvg('clock')}</span>
            ${renderStatusTag(programme.statut || 'a_venir', content)}
          </div>
          <h3 class="card__title">${escapeHtml(programme.carteAttenteTitre || 'Programme en cours de finalisation')}</h3>
          <p class="card__body">${escapeHtml(programme.carteAttenteTexte || '')}</p>
        </article>
        <article class="card card--a-venir">
          <div class="card__header">
            <span class="card__icon">${getIconSvg('shield')}</span>
            ${renderStatusTag(comite.statut || 'a_venir', content)}
          </div>
          <h3 class="card__title">${escapeHtml(comite.etatVideTitre || 'Liste bientôt publiée')}</h3>
          <p class="card__body">${escapeHtml(comite.etatVideTexte || '')}</p>
        </article>
        <article class="card card--featured">
          <div class="card__header">
            <span class="card__icon">${getIconSvg('check')}</span>
            ${renderStatusTag(feua.statut || 'confirme', content)}
          </div>
          <h3 class="card__title">${escapeHtml(feua.sigle || 'FEUA')}</h3>
          <p class="card__body">${escapeHtml(feua.description || '')}</p>
        </article>
      `;
    }
  } catch {
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent =
        'Impossible de charger content.json. Ouvrez le site via un serveur HTTP statique.';
    }
  }
}

initHomeShell();
