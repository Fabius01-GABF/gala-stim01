/**
 * Contrôleur modulaire des pages secondaires (Phase 5).
 * Lit le marqueur <body data-page="..."> et hydrate la page depuis content.json.
 */

import SITE_CONFIG from '../config.js';
import { loadContent, escapeHtml } from './content-loader.js';
import { initPageLayout } from './layout.js';
import { renderStatusTag, renderAccordion, initValidatedForm } from './components.js';
import { getIconSvg } from './icons.js';

async function initSecondaryPage() {
  const pageId = document.body.getAttribute('data-page') || '';
  const pageTitle = document.body.getAttribute('data-page-title') || '';
  const activeId = document.body.getAttribute('data-active-nav') || pageId;

  try {
    const content = await loadContent('content.json');

    initPageLayout(content, {
      activeId,
      pageTitle,
      transparentHeader: false,
      showBreadcrumb: pageId !== '404',
    });

    const handlers = {
      'a-propos': renderAPropos,
      programme: renderProgramme,
      'dress-code': renderDressCode,
      lieu: renderLieu,
      comite: renderComite,
      etablissements: renderEtablissements,
      sponsors: renderSponsors,
      galerie: renderGalerie,
      actualites: renderActualites,
      telechargements: renderTelechargements,
      faq: renderFaq,
      'espace-medias': renderEspaceMedias,
      mentions: renderMentions,
      confidentialite: renderConfidentialite,
      404: render404,
    };

    const handler = handlers[pageId];
    if (handler) handler(content);
  } catch {
    const err = document.getElementById('page-load-error');
    if (err) err.hidden = false;
  }
}

/* --------------------------------------------------------------------------
   À propos
   -------------------------------------------------------------------------- */

function renderAPropos(content) {
  const devEl = document.getElementById('apropos-developpement');
  const schoolsEl = document.getElementById('apropos-schools');
  const ap = content?.aPropos || {};

  if (devEl && Array.isArray(ap.developpement)) {
    devEl.innerHTML = ap.developpement.map((p) => `<p class="prose">${escapeHtml(p)}</p>`).join('');
  }

  if (schoolsEl) {
    const schools = content?.etablissements?.liste || [];
    schoolsEl.innerHTML = schools
      .map(
        (s) => `
        <a class="school-logo-pill" href="etablissements.html#${escapeHtml(s.id)}">
          <img src="${escapeHtml(s.logo)}" alt="Logo ${escapeHtml(s.sigle)}" loading="lazy" width="32" height="32" />
          <span>${escapeHtml(s.sigle)}</span>
        </a>
      `
      )
      .join('');
  }
}

/* --------------------------------------------------------------------------
   Programme (chronologie, filtre par temps fort, export .ics)
   -------------------------------------------------------------------------- */

function renderProgramme(content) {
  const prog = content?.programme || {};
  const filtersEl = document.getElementById('programme-filters');
  const timelineEl = document.getElementById('programme-timeline');
  const icsBtn = document.getElementById('programme-ics-btn');
  const alertForm = document.getElementById('programme-alert-form');

  const items = prog.creneaux?.length ? prog.creneaux : prog.tempsForts || [];
  let activeFilter = 'tous';

  function drawTimeline() {
    if (!timelineEl) return;
    const filtered =
      activeFilter === 'tous' ? items : items.filter((it) => it.id === activeFilter);

    timelineEl.innerHTML = filtered
      .map(
        (item) => `
        <article class="card timeline__item ${item.statut !== 'confirme' ? 'card--a-venir' : ''}">
          <span class="timeline__dot" aria-hidden="true"></span>
          <div class="card__header">
            <span class="tag tag--or">${escapeHtml(item.horaire || 'Heure à confirmer')}</span>
            ${renderStatusTag(item.statut || 'bientot', content)}
          </div>
          <h3 class="card__title">${escapeHtml(item.label || item.titre || '')}</h3>
          <p class="card__body">${escapeHtml(item.detail || item.description || '')}</p>
        </article>
      `
      )
      .join('');
  }

  if (filtersEl) {
    const cats = [{ id: 'tous', label: 'Tous les temps forts' }, ...(prog.tempsForts || [])];
    filtersEl.innerHTML = cats
      .map(
        (c) => `
        <button
          type="button"
          class="filter-pill"
          data-prog-filter="${escapeHtml(c.id)}"
          aria-pressed="${c.id === activeFilter ? 'true' : 'false'}"
        >
          ${escapeHtml(c.label)}
        </button>
      `
      )
      .join('');

    filtersEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-prog-filter]');
      if (!btn) return;
      activeFilter = btn.getAttribute('data-prog-filter') || 'tous';
      filtersEl.querySelectorAll('.filter-pill').forEach((p) => {
        p.setAttribute('aria-pressed', p === btn ? 'true' : 'false');
      });
      drawTimeline();
    });
  }

  drawTimeline();

  if (icsBtn) {
    icsBtn.addEventListener('click', () => {
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Gala STIM//Edition 1.0//FR',
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        'UID:gala-stim-edition-1-20261219@galastim.bj',
        'DTSTAMP:20261204T000000Z',
        'DTSTART;VALUE=DATE:20261219',
        'DTEND;VALUE=DATE:20261220',
        `SUMMARY:${content?.meta?.nomOfficiel || 'Gala de Confraternité des STIM'} (${content?.meta?.edition || 'Édition 1.0'})`,
        `DESCRIPTION:${content?.evenement?.dressCode?.titre || 'Dress code : traditionnel'} — ${content?.meta?.signature || ''} — Infos : ${content?.evenement?.contact?.telephone || '+229 01 62 38 24 49'}`,
        `LOCATION:${content?.evenement?.lieu?.valeur || 'Lieu à venir'}`,
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');

      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'gala-confraternite-stim-2026.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
  }

  if (alertForm) {
    const trap = alertForm.querySelector('.field--trap input');
    if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
    initValidatedForm(alertForm, { content, endpoint: SITE_CONFIG.forms.alertEndpoint });
  }
}

/* --------------------------------------------------------------------------
   Dress code
   -------------------------------------------------------------------------- */

function renderDressCode(content) {
  const dc = content?.dressCode || {};
  const renderList = (id, items) => {
    const el = document.getElementById(id);
    if (!el || !Array.isArray(items)) return;
    el.innerHTML = items
      .map((t) => `<li>${getIconSvg('check')}<span>${escapeHtml(t)}</span></li>`)
      .join('');
  };
  renderList('dress-femmes-list', dc.conseilsFemmes);
  renderList('dress-hommes-list', dc.conseilsHommes);
}

/* --------------------------------------------------------------------------
   Lieu et accès (état « à venir » puis carte OpenStreetMap)
   -------------------------------------------------------------------------- */

function renderLieu(content) {
  const lieu = content?.evenement?.lieu || {};
  const pendingBlock = document.getElementById('lieu-a-venir-block');
  const confirmedBlock = document.getElementById('lieu-confirme-block');
  const alertForm = document.getElementById('lieu-alert-form');

  const isConfirmed = lieu.statut === 'confirme' && lieu.coordonnees;
  if (pendingBlock) pendingBlock.hidden = isConfirmed;
  if (confirmedBlock) confirmedBlock.hidden = !isConfirmed;

  if (isConfirmed && confirmedBlock) {
    const { lat, lon } = lieu.coordonnees;
    const osmEl = document.getElementById('lieu-osm-frame');
    const osmLink = document.getElementById('lieu-osm-link');
    const addrEl = document.getElementById('lieu-adresse');
    if (addrEl) addrEl.textContent = lieu.adresse || '';
    if (osmEl) {
      const bbox = `${lon - 0.01},${lat - 0.01},${lon + 0.01},${lat + 0.01}`;
      osmEl.src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lon}`)}`;
    }
    if (osmLink) {
      osmLink.href = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lon)}#map=16/${lat}/${lon}`;
    }
  }

  if (alertForm) {
    const trap = alertForm.querySelector('.field--trap input');
    if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
    initValidatedForm(alertForm, { content, endpoint: SITE_CONFIG.forms.alertEndpoint });
  }
}

/* --------------------------------------------------------------------------
   Comité d'organisation
   -------------------------------------------------------------------------- */

function renderComite(content) {
  const comite = content?.comite || {};
  const emptyCard = document.getElementById('comite-empty-card');
  const membersGrid = document.getElementById('comite-members-grid');
  const polesEl = document.getElementById('comite-poles-list');
  const schoolsEl = document.getElementById('comite-schools-logos');

  const membres = Array.isArray(comite.membres) ? comite.membres : [];
  if (emptyCard) emptyCard.hidden = membres.length > 0;

  if (membersGrid && membres.length > 0) {
    membersGrid.hidden = false;
    membersGrid.innerHTML = membres
      .map(
        (m) => `
        <article class="card">
          ${m.photo ? `<div class="member-photo"><img src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.nom)}" loading="lazy" /></div>` : ''}
          <div class="card__header">
            <span class="tag tag--or">${escapeHtml(m.pole || '')}</span>
            <span class="tag">${escapeHtml(m.entite || '')}</span>
          </div>
          <h3 class="card__title">${escapeHtml(m.nom)}</h3>
          <p class="card__body">${escapeHtml(m.fonction || '')}${m.filiere ? ` · ${escapeHtml(m.filiere)}` : ''}</p>
        </article>
      `
      )
      .join('');
  }

  if (polesEl) {
    polesEl.innerHTML = (comite.poles || [])
      .map((p) => `<span class="tag">${escapeHtml(p)}</span>`)
      .join('');
  }

  if (schoolsEl) {
    schoolsEl.innerHTML = (content?.etablissements?.liste || [])
      .map(
        (s) => `
        <a class="school-logo-pill" href="etablissements.html#${escapeHtml(s.id)}">
          <img src="${escapeHtml(s.logo)}" alt="Logo ${escapeHtml(s.sigle)}" loading="lazy" width="32" height="32" />
          <span>${escapeHtml(s.sigle)}</span>
        </a>
      `
      )
      .join('');
  }
}

/* --------------------------------------------------------------------------
   Établissements et entités
   -------------------------------------------------------------------------- */

function renderEtablissements(content) {
  const grid = document.getElementById('etablissements-grid');
  if (!grid) return;
  const liste = content?.etablissements?.liste || [];

  grid.innerHTML = liste
    .map(
      (s) => `
      <article class="card ${s.statut === 'a_venir' ? 'card--a-venir' : ''}" id="${escapeHtml(s.id)}">
        <div class="school-card__logo">
          <img src="${escapeHtml(s.logo)}" alt="Logo ${escapeHtml(s.sigle)}" loading="lazy" />
        </div>
        <div class="card__header">
          <span class="tag tag--or">${escapeHtml(s.sigle)}</span>
          ${renderStatusTag(s.statut || 'confirme', content)}
        </div>
        <h2 class="card__title">${escapeHtml(s.nomComplet)}</h2>
        <p class="card__body">${escapeHtml(s.description)}</p>
        <div class="card__footer">
          ${
            s.lienStatut === 'confirme' && s.lienOfficiel
              ? `<a class="btn btn--secondary btn--sm" href="${escapeHtml(s.lienOfficiel)}" target="_blank" rel="noopener noreferrer">Site officiel</a>`
              : `<span class="tag tag--a_venir">Lien officiel et représentants à confirmer</span>`
          }
        </div>
      </article>
    `
    )
    .join('');
}

/* --------------------------------------------------------------------------
   Sponsors et partenaires (FEUA en vedette, niveaux, emplacements vides, galerie)
   -------------------------------------------------------------------------- */

function renderSponsors(content) {
  const sp = content?.sponsors || {};
  const feuaEl = document.getElementById('sponsors-feua-spot');
  const levelsEl = document.getElementById('sponsors-levels-grid');
  const advantagesEl = document.getElementById('sponsors-advantages-list');
  const visualsEl = document.getElementById('sponsors-visuals-grid');
  const partnerForm = document.getElementById('sponsors-partner-form');
  const levelSelect = document.getElementById('sp-niveau');

  const confirmes = sp.confirmes || [];
  const feua = confirmes.find((s) => s.vedette) || confirmes[0];

  if (feuaEl && feua) {
    const fbHtml =
      feua.lienFacebookStatut === 'confirme' && feua.lienFacebook
        ? `<a class="btn btn--secondary btn--sm" href="${escapeHtml(feua.lienFacebook)}" target="_blank" rel="noopener noreferrer">Visiter la page Facebook</a>`
        : `<span class="tag tag--a_venir">${escapeHtml(feua.lienFacebookLabel || 'Lien Facebook à confirmer')}</span>`;

    feuaEl.innerHTML = `
      <div class="card__header">
        <span class="tag tag--confirme"><span class="tag__dot" aria-hidden="true"></span>Sponsor confirmé</span>
        <span class="tag tag--or">En vedette</span>
      </div>
      <div class="sponsor-featured">
        <div class="sponsor-logo-box">
          <img src="${escapeHtml(feua.logo)}" alt="Logo ${escapeHtml(feua.sigle || 'FEUA')}" />
        </div>
        <div>
          <h2 class="card__title">${escapeHtml(feua.nom)}</h2>
          <p class="card__body">${escapeHtml(feua.description)}</p>
          <div class="card__footer">${fbHtml}</div>
        </div>
      </div>
    `;
  }

  if (levelsEl) {
    const niveaux = sp.niveaux || [];
    levelsEl.innerHTML = niveaux
      .map((niv) => {
        const matched = confirmes.filter((c) => c.niveau === niv.id);
        const emptyCount = Math.max(0, (niv.emplacementsVides || 2) - matched.length);
        const cards = [
          ...matched.map(
            (c) => `
            <article class="card card--featured">
              <div class="sponsor-logo-box"><img src="${escapeHtml(c.logo)}" alt="Logo ${escapeHtml(c.nom)}" loading="lazy" /></div>
              <h4 class="card__title">${escapeHtml(c.sigle || c.nom)}</h4>
              <p class="card__body">${escapeHtml(c.description || '')}</p>
            </article>
          `
          ),
          ...Array.from({ length: emptyCount }, () => `
            <article class="card card--a-venir">
              <div class="card__header">
                <span class="tag tag--a_venir">Disponible</span>
              </div>
              <h4 class="card__title">Votre logo ici</h4>
              <p class="card__body">Emplacement réservé pour cette catégorie (${escapeHtml(niv.nom)}).</p>
              <div class="card__footer">
                <a class="btn btn--ghost btn--sm" href="#devenir-partenaire">Réserver cet emplacement</a>
              </div>
            </article>
          `),
        ].join('');

        return `
          <div style="margin-bottom: var(--espace-6);">
            <h3 style="margin-bottom: var(--espace-3);">${escapeHtml(niv.nom)}</h3>
            <div class="grid grid--3">${cards}</div>
          </div>
        `;
      })
      .join('');
  }

  if (advantagesEl && Array.isArray(sp.avantagesNiveaux)) {
    advantagesEl.innerHTML = sp.avantagesNiveaux
      .map(
        (av) => `
        <article class="card">
          <h3 class="card__title">${escapeHtml(av.niveau)}</h3>
          <p class="card__body">${escapeHtml(av.detail)}</p>
        </article>
      `
      )
      .join('');
  }

  if (visualsEl && Array.isArray(sp.galerieVisuels)) {
    renderLightboxGallery(visualsEl, sp.galerieVisuels);
  }

  if (levelSelect && Array.isArray(sp.niveaux)) {
    levelSelect.innerHTML = sp.niveaux
      .map((n) => `<option value="${escapeHtml(n.id)}">${escapeHtml(n.nom)}</option>`)
      .join('');
  }

  if (partnerForm) {
    const trap = partnerForm.querySelector('.field--trap input');
    if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
    initValidatedForm(partnerForm, { content, endpoint: SITE_CONFIG.forms.partnerEndpoint });
  }
}

/* --------------------------------------------------------------------------
   Galerie + Visionneuse plein écran (clavier et tactile)
   -------------------------------------------------------------------------- */

function renderGalerie(content) {
  const gal = content?.galerie || {};
  const filtersEl = document.getElementById('galerie-filters');
  const gridEl = document.getElementById('galerie-grid');
  if (!gridEl) return;

  const items = gal.items || [];
  let activeCat = 'tous';

  function draw() {
    const filtered = activeCat === 'tous' ? items : items.filter((i) => i.categorie === activeCat);
    renderLightboxGallery(gridEl, filtered, true);
  }

  if (filtersEl) {
    const cats = ['tous', ...new Set(items.map((i) => i.categorie))];
    filtersEl.innerHTML = cats
      .map(
        (c) => `
        <button type="button" class="filter-pill" data-gal-cat="${escapeHtml(c)}" aria-pressed="${c === activeCat ? 'true' : 'false'}">
          ${escapeHtml(c === 'tous' ? 'Tous les visuels' : c)}
        </button>
      `
      )
      .join('');

    filtersEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gal-cat]');
      if (!btn) return;
      activeCat = btn.getAttribute('data-gal-cat') || 'tous';
      filtersEl.querySelectorAll('.filter-pill').forEach((p) => {
        p.setAttribute('aria-pressed', p === btn ? 'true' : 'false');
      });
      draw();
    });
  }

  draw();
}

function renderLightboxGallery(container, items, withDownload = false) {
  container.innerHTML = items
    .map(
      (item, idx) => `
      <article class="card media-card">
        <button type="button" class="media-card__trigger" data-lb-idx="${idx}" aria-label="Agrandir : ${escapeHtml(item.titre)}">
          <div class="media-card__thumb">
            <img src="${escapeHtml(item.thumb || item.preview || item.src)}" alt="${escapeHtml(item.alt || item.titre)}" loading="lazy" />
          </div>
        </button>
        <div class="media-card__body">
          ${item.categorie ? `<span class="tag tag--or">${escapeHtml(item.categorie)}</span>` : ''}
          <h3 class="card__title">${escapeHtml(item.titre)}</h3>
          ${
            withDownload
              ? `<div class="card__footer"><a class="btn btn--ghost btn--sm" href="${escapeHtml(item.src)}" download>Télécharger</a></div>`
              : ''
          }
        </div>
      </article>
    `
    )
    .join('');

  container.onclick = (e) => {
    const trigger = e.target.closest('[data-lb-idx]');
    if (!trigger) return;
    openLightbox(items, Number(trigger.getAttribute('data-lb-idx')), trigger);
  };
}

function openLightbox(items, startIndex, restoreEl) {
  let backdrop = document.getElementById('global-lightbox');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'global-lightbox';
    backdrop.className = 'lightbox-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Visionneuse d’images plein écran');
    backdrop.innerHTML = `
      <div class="lightbox-bar">
        <span class="tag tag--or" id="lb-counter"></span>
        <div class="btn-group">
          <a class="btn btn--secondary btn--sm" id="lb-download" href="#" download>Télécharger</a>
          <button type="button" class="dialog__close" id="lb-close" aria-label="Fermer la visionneuse">
            ${getIconSvg('close')}
          </button>
        </div>
      </div>
      <div class="lightbox-stage">
        <button type="button" class="lightbox-nav" id="lb-prev" aria-label="Image précédente">&lt;</button>
        <img class="lightbox-img" id="lb-img" alt="" />
        <button type="button" class="lightbox-nav" id="lb-next" aria-label="Image suivante">&gt;</button>
      </div>
      <p class="lightbox-caption" id="lb-caption"></p>
    `;
    document.body.appendChild(backdrop);
  }

  let idx = startIndex;
  const imgEl = backdrop.querySelector('#lb-img');
  const captionEl = backdrop.querySelector('#lb-caption');
  const counterEl = backdrop.querySelector('#lb-counter');
  const dlEl = backdrop.querySelector('#lb-download');
  const closeBtn = backdrop.querySelector('#lb-close');
  const prevBtn = backdrop.querySelector('#lb-prev');
  const nextBtn = backdrop.querySelector('#lb-next');

  function update() {
    const item = items[idx];
    if (!item) return;
    imgEl.src = item.src;
    imgEl.alt = item.alt || item.titre || '';
    captionEl.textContent = item.titre || '';
    counterEl.textContent = `${idx + 1} / ${items.length}`;
    dlEl.href = item.src;
  }

  function step(delta) {
    idx = (idx + delta + items.length) % items.length;
    update();
  }

  function close() {
    backdrop.hidden = true;
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    if (restoreEl && typeof restoreEl.focus === 'function') restoreEl.focus();
  }

  function onKey(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  }

  let touchX = 0;
  imgEl.ontouchstart = (e) => {
    if (e.touches.length === 1) touchX = e.touches[0].clientX;
  };
  imgEl.ontouchend = (e) => {
    if (e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - touchX;
      if (dx > 45) step(-1);
      else if (dx < -45) step(1);
    }
  };

  prevBtn.onclick = () => step(-1);
  nextBtn.onclick = () => step(1);
  closeBtn.onclick = close;
  backdrop.onclick = (e) => {
    if (e.target === backdrop) close();
  };

  backdrop.hidden = false;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey);
  update();
  closeBtn.focus();
}

/* --------------------------------------------------------------------------
   Actualités, Téléchargements, FAQ, Espace médias, Mentions, Confidentialité
   -------------------------------------------------------------------------- */

function renderActualites(content) {
  const act = content?.actualites || {};
  const grid = document.getElementById('actualites-grid');
  const alertForm = document.getElementById('actualites-alert-form');

  if (grid) {
    grid.innerHTML = (act.items || [])
      .map(
        (item) => `
        <article class="card media-card">
          <div class="media-card__thumb">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.titre)}" loading="lazy" />
          </div>
          <div class="media-card__body">
            <div class="card__header">
              <span class="tag tag--or">${escapeHtml(item.categorie)}</span>
              <span class="text-muted">${escapeHtml(item.date)}</span>
            </div>
            <h2 class="card__title">${escapeHtml(item.titre)}</h2>
            <p class="card__body">${escapeHtml(item.resume)}</p>
            <div class="card__footer">
              <a class="btn btn--secondary btn--sm" href="${escapeHtml(item.lien)}">${escapeHtml(item.lienTexte)}</a>
            </div>
          </div>
        </article>
      `
      )
      .join('');
  }

  if (alertForm) {
    const trap = alertForm.querySelector('.field--trap input');
    if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
    initValidatedForm(alertForm, { content, endpoint: SITE_CONFIG.forms.alertEndpoint });
  }
}

function renderTelechargements(content) {
  const dl = content?.telechargements || {};
  const availEl = document.getElementById('dl-disponibles-grid');
  const pendingEl = document.getElementById('dl-avenir-grid');

  if (availEl) {
    availEl.innerHTML = (dl.disponibles || [])
      .map(
        (d) => `
        <article class="card">
          <div class="download-row">
            <img class="download-row__thumb" src="${escapeHtml(d.thumb || d.href)}" alt="${escapeHtml(d.titre)}" loading="lazy" />
            <div>
              <h2 class="card__title">${escapeHtml(d.titre)}</h2>
              <p class="card__body">${escapeHtml(d.format)} · ${escapeHtml(d.poids)}</p>
              <a class="btn btn--primary btn--sm" href="${escapeHtml(d.href)}" download>Télécharger</a>
            </div>
          </div>
        </article>
      `
      )
      .join('');
  }

  if (pendingEl) {
    pendingEl.innerHTML = (dl.aVenir || [])
      .map(
        (d) => `
        <article class="card card--a-venir">
          <div class="card__header">
            <span class="tag">${escapeHtml(d.format)}</span>
            ${renderStatusTag(d.statut || 'a_venir', content)}
          </div>
          <h3 class="card__title">${escapeHtml(d.titre)}</h3>
          <p class="card__body">Fichier en cours de préparation par le pôle communication.</p>
        </article>
      `
      )
      .join('');
  }
}

function renderFaq(content) {
  const items = content?.faq?.items || [];
  const themesEl = document.getElementById('faq-themes');
  const searchEl = document.getElementById('faq-search');
  const accEl = document.getElementById('faq-accordion');
  if (!accEl) return;

  let activeTheme = 'Tous';
  let query = '';

  function draw() {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const okTheme = activeTheme === 'Tous' || item.theme === activeTheme;
      const okSearch =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.reponse.toLowerCase().includes(q) ||
        (item.theme || '').toLowerCase().includes(q);
      return okTheme && okSearch;
    });
    renderAccordion(accEl, filtered);
  }

  if (themesEl) {
    const themes = ['Tous', ...new Set(items.map((i) => i.theme))];
    themesEl.innerHTML = themes
      .map(
        (t) => `
        <button type="button" class="filter-pill" data-faq-theme="${escapeHtml(t)}" aria-pressed="${t === activeTheme ? 'true' : 'false'}">
          ${escapeHtml(t)}
        </button>
      `
      )
      .join('');

    themesEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-faq-theme]');
      if (!btn) return;
      activeTheme = btn.getAttribute('data-faq-theme') || 'Tous';
      themesEl.querySelectorAll('.filter-pill').forEach((p) => {
        p.setAttribute('aria-pressed', p === btn ? 'true' : 'false');
      });
      draw();
    });
  }

  if (searchEl) {
    searchEl.addEventListener('input', () => {
      query = searchEl.value;
      draw();
    });
  }

  draw();
}

function renderEspaceMedias(content) {
  const em = content?.espaceMedias || {};
  const pressBody = document.getElementById('medias-communique-body');
  const logosEl = document.getElementById('medias-logos-grid');

  if (pressBody && Array.isArray(em.communiqueParagraphes)) {
    pressBody.innerHTML = em.communiqueParagraphes
      .map((p) => `<p class="prose">${escapeHtml(p)}</p>`)
      .join('');
  }

  if (logosEl) {
    const schools = content?.etablissements?.liste || [];
    logosEl.innerHTML = schools
      .map(
        (s) => `
        <article class="card">
          <div class="school-card__logo">
            <img src="${escapeHtml(s.logo)}" alt="Logo ${escapeHtml(s.sigle)}" loading="lazy" />
          </div>
          <h3 class="card__title">${escapeHtml(s.sigle)}</h3>
          <a class="btn btn--ghost btn--sm" href="${escapeHtml(s.logo)}" download>Télécharger le logo</a>
        </article>
      `
      )
      .join('');
  }
}

function renderMentions() {}
function renderConfidentialite() {}
function render404() {}

initSecondaryPage();
