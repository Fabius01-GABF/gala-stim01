/**
 * Page d'accueil complète (Phase 2) — Gala de Confraternité des STIM · Édition 1.0.
 * Alimentée intégralement depuis content.json et config.js.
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

async function initHomePage() {
  const loaderEl = document.getElementById('page-loader');
  setupBriefLoader(loaderEl);

  const errorBox = document.getElementById('content-load-error');
  try {
    const content = await loadContent('content.json');

    initPageLayout(content, {
      activeId: 'accueil',
      pageTitle: '',
      transparentHeader: false,
      showBreadcrumb: false,
    });

    renderMarquee(content);
    renderHero(content);
    initCountdown(content);
    renderInfosCles(content);
    renderManifesto(content);
    renderProgressiveProgramme(content);
    renderPassesPreview(content);
    renderTonTicket(content);
    renderDuClicAuTicket(content);
    renderDressCodePreview(content);
    renderJySeraiPreview(content);
    renderComitePreview(content);
    renderSponsorsPreview(content);
    renderVocabulaire(content);
    renderResteConnecte(content);
    renderFaqShort(content);
    renderContactSection(content);
  } catch {
    if (errorBox) {
      errorBox.hidden = false;
    }
  } finally {
    dismissLoader(loaderEl);
  }
}

/* --------------------------------------------------------------------------
   Chargeur bref (<= 1,2 s, ignoré au rechargement et en mouvement réduit)
   -------------------------------------------------------------------------- */

function setupBriefLoader(loaderEl) {
  if (!loaderEl) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const alreadySeen = sessionStorage.getItem('stim_loader_seen') === '1';

  if (!SITE_CONFIG.features.showLoader || reduced || alreadySeen) {
    loaderEl.hidden = true;
    return;
  }

  loaderEl.hidden = false;
  sessionStorage.setItem('stim_loader_seen', '1');

  const maxTimer = setTimeout(() => dismissLoader(loaderEl), SITE_CONFIG.features.loaderMaxDurationMs);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      clearTimeout(maxTimer);
      setTimeout(() => dismissLoader(loaderEl), 250);
    });
  }
}

function dismissLoader(loaderEl) {
  if (!loaderEl || loaderEl.hidden) return;
  loaderEl.classList.add('is-done');
  setTimeout(() => {
    loaderEl.hidden = true;
  }, 320);
}

/* --------------------------------------------------------------------------
   Bandeau défilant
   -------------------------------------------------------------------------- */

function renderMarquee(content) {
  const track = document.getElementById('marquee-track');
  if (!track) return;
  const text = content?.meta?.bandeauDefilant || 'Gala de Confraternité des STIM · Édition 1.0 · 19 décembre 2026';
  const diamondSvg =
    '<svg class="marquee-bar__diamond" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><polygon points="6,0 12,6 6,12 0,6"/></svg>';

  const chunk = `<span class="marquee-bar__item">${diamondSvg}<span>${escapeHtml(text)}</span></span>`;
  // Deux répétitions complètes (4 items x 2) pour défilement continu sans couture
  track.innerHTML = chunk.repeat(6);
}

/* --------------------------------------------------------------------------
   Héros et compte à rebours
   -------------------------------------------------------------------------- */

function renderHero(content) {
  const h = content?.heros || {};
  const evt = content?.evenement || {};

  const badgeSlot = document.getElementById('hero-date-badge');
  if (badgeSlot) renderDateBadge(badgeSlot, evt);

  const portraitImg = document.getElementById('hero-portrait-img');
  if (portraitImg && h.visuel) {
    portraitImg.src = h.visuel.src;
    if (h.visuel.srcset) portraitImg.srcset = h.visuel.srcset;
    if (h.visuel.sizes) portraitImg.sizes = h.visuel.sizes;
    portraitImg.alt = h.visuel.alt || '';
  }
}

function initCountdown(content) {
  const grid = document.getElementById('hero-countdown');
  const statusEl = document.getElementById('hero-countdown-status');
  if (!grid || !statusEl) return;

  const labels = content?.heros?.compteARebours || {};
  const targetStart = new Date(`${content?.evenement?.dateIso || '2026-12-19'}T00:00:00+01:00`).getTime();
  const targetEnd = new Date(`${content?.evenement?.dateIso || '2026-12-19'}T23:59:59+01:00`).getTime();

  const daysEl = grid.querySelector('[data-unit="days"]');
  const hoursEl = grid.querySelector('[data-unit="hours"]');
  const minsEl = grid.querySelector('[data-unit="minutes"]');
  const secsEl = grid.querySelector('[data-unit="seconds"]');

  function update() {
    const now = Date.now();
    if (now >= targetStart && now <= targetEnd) {
      grid.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = labels.aujourdHui || 'Le gala a lieu aujourd’hui';
      return false;
    }
    if (now > targetEnd) {
      grid.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = labels.termine || 'Merci d’être venus';
      return false;
    }

    const diff = Math.max(0, targetStart - now);
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    if (daysEl) daysEl.textContent = String(days).padStart(2, '0');
    if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
    if (minsEl) minsEl.textContent = String(mins).padStart(2, '0');
    if (secsEl) secsEl.textContent = String(secs).padStart(2, '0');
    return true;
  }

  if (update()) {
    const timer = setInterval(() => {
      if (!update()) clearInterval(timer);
    }, 1000);
  }
}

/* --------------------------------------------------------------------------
   Bandeau des informations clés
   -------------------------------------------------------------------------- */

function renderInfosCles(content) {
  const grid = document.getElementById('home-infos-cles');
  if (!grid) return;
  const infos = content?.infosCles || [];

  grid.innerHTML = infos
    .map(
      (item) => `
      <article class="card card--interactive">
        <div class="card__header">
          <span class="card__icon">${getIconSvg(item.icone)}</span>
          <span class="tag tag--or">${escapeHtml(item.titre)}</span>
        </div>
        <h3 class="card__title">${escapeHtml(item.valeur)}</h3>
        <p class="card__body">${escapeHtml(item.mention)}</p>
        <div class="card__footer">
          <a class="btn btn--ghost btn--sm" href="${escapeHtml(item.lien)}">
            <span>${escapeHtml(item.lienTexte)}</span>
            ${getIconSvg('arrowRight')}
          </a>
        </div>
      </article>
    `
    )
    .join('');
}

/* --------------------------------------------------------------------------
   Manifeste dépliable (« En savoir plus »)
   -------------------------------------------------------------------------- */

function renderManifesto(content) {
  const ap = content?.aPropos || {};
  const extraEl = document.getElementById('manifesto-extra');
  const toggleBtn = document.getElementById('manifesto-toggle');
  const logosEl = document.getElementById('manifesto-schools');

  if (extraEl) {
    const devParagraphs = Array.isArray(ap.developpement)
      ? ap.developpement.map((p) => `<p class="prose">${escapeHtml(p)}</p>`).join('')
      : '';
    extraEl.innerHTML = `
      ${devParagraphs}
      <p class="script-accent manifesto-box__quote">${escapeHtml(ap.citationComite || '')}</p>
      <div class="notice">
        ${getIconSvg('info')}
        <span>${escapeHtml(ap.chiffresMessage || '')}</span>
      </div>
    `;
  }

  if (toggleBtn && extraEl) {
    const labelMore = ap.boutonDeplier || 'En savoir plus';
    const labelLess = ap.boutonReplier || 'Réduire';
    toggleBtn.textContent = labelMore;

    toggleBtn.addEventListener('click', () => {
      const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      extraEl.hidden = expanded;
      toggleBtn.textContent = expanded ? labelMore : labelLess;
    });
  }

  if (logosEl) {
    const schools = content?.etablissements?.liste || [];
    logosEl.innerHTML = schools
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
   Programme et invités en révélation progressive + fenêtre de détail
   -------------------------------------------------------------------------- */

function renderProgressiveProgramme(content) {
  const prog = content?.programme || {};
  const grid = document.getElementById('home-programme-grid');
  const backdrop = document.getElementById('reveal-dialog-backdrop');
  if (!grid || !backdrop) return;

  const dialog = createDialogController(backdrop);
  const items = [...(prog.tempsForts || []), ...(prog.invites || [])];

  grid.innerHTML = items
    .map(
      (item, index) => `
      <button
        type="button"
        class="card card--interactive card--a-venir reveal-card"
        data-reveal-index="${index}"
      >
        <div class="card__header">
          <span class="reveal-card__cat">${escapeHtml(item.categorie || 'Programme')}</span>
          ${renderStatusTag(item.statut || 'bientot', content)}
        </div>
        <h3 class="card__title">${escapeHtml(item.label)}</h3>
        <p class="card__body">${escapeHtml(item.horaire || 'À confirmer')}</p>
        <span class="reveal-card__hint">
          <span>Voir le détail</span>
          ${getIconSvg('arrowRight')}
        </span>
      </button>
    `
    )
    .join('');

  const dialogTitle = document.getElementById('reveal-dialog-title');
  const dialogStatus = document.getElementById('reveal-dialog-status');
  const dialogBody = document.getElementById('reveal-dialog-body');
  const dialogSchedule = document.getElementById('reveal-dialog-schedule');

  grid.addEventListener('click', (event) => {
    const cardBtn = event.target.closest('[data-reveal-index]');
    if (!cardBtn) return;
    const item = items[Number(cardBtn.getAttribute('data-reveal-index'))];
    if (!item) return;

    if (dialogTitle) dialogTitle.textContent = item.label || '';
    if (dialogStatus) dialogStatus.innerHTML = renderStatusTag(item.statut || 'bientot', content);
    if (dialogSchedule) dialogSchedule.textContent = item.horaire || '';
    if (dialogBody) dialogBody.textContent = item.detail || '';
    dialog.open(cardBtn);
  });
}

/* --------------------------------------------------------------------------
   Aperçu des pass
   -------------------------------------------------------------------------- */

function renderPassesPreview(content) {
  const grid = document.getElementById('home-passes-grid');
  if (!grid) return;
  const passes = content?.billetterie?.passes || [];
  grid.innerHTML = passes.map((pass) => buildTicketHtml(pass, content)).join('');
}

/* --------------------------------------------------------------------------
   Aperçu Dress code
   -------------------------------------------------------------------------- */

function renderDressCodePreview(content) {
  const listEl = document.getElementById('home-dress-points');
  if (!listEl) return;
  const points = content?.dressCode?.points || [];
  listEl.innerHTML = points
    .map(
      (pt) => `
      <li>
        ${getIconSvg('check')}
        <span>${escapeHtml(pt)}</span>
      </li>
    `
    )
    .join('');
}

/* --------------------------------------------------------------------------
   Aperçu J'y serai
   -------------------------------------------------------------------------- */

function renderJySeraiPreview(content) {
  const jys = content?.jySerai || {};
  const img = document.getElementById('home-jyserai-img');
  const stepsEl = document.getElementById('home-jyserai-steps');

  if (img && jys.visuelPreview) {
    img.src = jys.visuelPreview;
    img.alt = jys.visuelPreviewAlt || '';
  }

  if (stepsEl) {
    const etapes = jys.etapes || [];
    stepsEl.innerHTML = etapes
      .map(
        (step) => `
        <li class="step-item">
          <span class="step-item__num">${escapeHtml(step.numero)}</span>
          <div>
            <strong class="step-item__title">${escapeHtml(step.titre)}</strong>
            <span class="step-item__text">${escapeHtml(step.texte)}</span>
          </div>
        </li>
      `
      )
      .join('');
  }
}

/* --------------------------------------------------------------------------
   Aperçu Comité
   -------------------------------------------------------------------------- */

function renderComitePreview(content) {
  const comite = content?.comite || {};
  const polesEl = document.getElementById('home-comite-poles');
  const statusEl = document.getElementById('home-comite-status');

  if (statusEl) {
    statusEl.innerHTML = renderStatusTag(comite.statut || 'a_venir', content);
  }

  if (polesEl) {
    const poles = comite.poles || [];
    polesEl.innerHTML = poles
      .map((pole) => `<span class="tag">${escapeHtml(pole)}</span>`)
      .join('');
  }
}

/* --------------------------------------------------------------------------
   Aperçu Sponsors (FEUA en vedette + bandeau + appel partenaires)
   -------------------------------------------------------------------------- */

function renderSponsorsPreview(content) {
  const sponsors = content?.sponsors || {};
  const feuaCard = document.getElementById('home-feua-card');
  const marqueeTrack = document.getElementById('home-sponsors-marquee');
  const callImg = document.getElementById('home-sponsors-call-img');

  const feua = (sponsors.confirmes || []).find((s) => s.vedette) || sponsors.confirmes?.[0];
  if (feuaCard && feua) {
    const fbAction =
      feua.lienFacebookStatut === 'confirme' && feua.lienFacebook
        ? `<a class="btn btn--secondary btn--sm" href="${escapeHtml(feua.lienFacebook)}" target="_blank" rel="noopener noreferrer">Page Facebook de la FEUA</a>`
        : `<span class="tag tag--a_venir">${escapeHtml(feua.lienFacebookLabel || 'Lien Facebook à confirmer')}</span>`;

    feuaCard.innerHTML = `
      <div class="card__header">
        <span class="tag tag--confirme"><span class="tag__dot" aria-hidden="true"></span>Sponsor confirmé</span>
        <span class="tag tag--or">En vedette</span>
      </div>
      <div class="sponsor-featured">
        <div class="sponsor-logo-box">
          <img src="${escapeHtml(feua.logo)}" alt="Logo ${escapeHtml(feua.sigle || 'FEUA')}" loading="lazy" width="104" height="104" />
        </div>
        <div>
          <h3 class="card__title">${escapeHtml(feua.nom)}</h3>
          <p class="card__body">${escapeHtml(feua.description)}</p>
          <div class="card__footer">${fbAction}</div>
        </div>
      </div>
    `;
  }

  if (marqueeTrack) {
    const confirmedItems = (sponsors.confirmes || []).map(
      (s) => `
      <div class="sponsor-slot-pill sponsor-slot-pill--confirmed">
        <img src="${escapeHtml(s.logo)}" alt="Logo ${escapeHtml(s.sigle || s.nom)}" loading="lazy" width="36" height="36" />
        <span>${escapeHtml(s.sigle || s.nom)}</span>
      </div>
    `
    );

    const totalSlots = 6;
    const missingCount = Math.max(0, totalSlots - confirmedItems.length);
    const emptySlots = Array.from({ length: missingCount }, () => `
      <a class="sponsor-slot-pill" href="sponsors.html#devenir-partenaire">
        ${getIconSvg('sparkles')}
        <span>Votre logo ici — Devenir partenaire</span>
      </a>
    `);

    const allPills = [...confirmedItems, ...emptySlots].join('');
    marqueeTrack.innerHTML = allPills + allPills;
  }

  if (callImg && sponsors.visuelAppelPreview) {
    callImg.src = sponsors.visuelAppelPreview;
    callImg.alt = sponsors.visuelAppelAlt || '';
  }
}

/* --------------------------------------------------------------------------
   FAQ courte
   -------------------------------------------------------------------------- */

function renderFaqShort(content) {
  const slot = document.getElementById('home-faq-accordion');
  if (!slot) return;
  const items = (content?.faq?.items || []).slice(0, 4);
  renderAccordion(slot, items);
}

/* --------------------------------------------------------------------------
   Contact et formulaire rapide
   -------------------------------------------------------------------------- */

function renderContactSection(content) {
  const evtContact = content?.evenement?.contact || {};
  const contactData = content?.contact || {};
  const waBtn = document.getElementById('home-whatsapp-btn');
  const selectEl = document.getElementById('home-contact-sujet');
  const formEl = document.getElementById('home-contact-form');

  if (waBtn) {
    const number = evtContact.whatsapp || SITE_CONFIG.contact.whatsappNumber;
    const text = encodeURIComponent(contactData.messageWhatsappPrefill || '');
    waBtn.href = `https://wa.me/${encodeURIComponent(number)}?text=${text}`;
  }

  if (selectEl && Array.isArray(contactData.sujets)) {
    selectEl.innerHTML = contactData.sujets
      .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
      .join('');
  }

  if (formEl) {
    const trap = formEl.querySelector('.field--trap input');
    if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
    initValidatedForm(formEl, {
      content,
      endpoint: SITE_CONFIG.forms.contactEndpoint,
    });
  }
}

/* --------------------------------------------------------------------------
   Ton ticket, Du clic au ticket, Vocabulaire, Reste connecté (Phase 5)
   -------------------------------------------------------------------------- */

function renderTonTicket(content) {
  const grid = document.getElementById('home-ton-ticket-grid');
  if (!grid) return;
  const cols = content?.tonTicket?.colonnes || [];
  grid.innerHTML = cols
    .map(
      (c) => `
      <article class="card">
        <div class="card__header">
          <span class="card__icon">${getIconSvg(c.icone)}</span>
          <span class="tag tag--or">${escapeHtml(c.titre)}</span>
        </div>
        <h3 class="card__title">${escapeHtml(c.titre)}</h3>
        <p class="card__body">${escapeHtml(c.texte)}</p>
      </article>
    `
    )
    .join('');
}

function renderDuClicAuTicket(content) {
  const grid = document.getElementById('home-clic-ticket-grid');
  if (!grid) return;
  const steps = content?.duClicAuTicket?.etapes || [];
  grid.innerHTML = steps
    .map(
      (s) => `
      <article class="card">
        <div class="card__header">
          <span class="step-item__num">${escapeHtml(s.numero)}</span>
        </div>
        <h3 class="card__title">${escapeHtml(s.titre)}</h3>
        <p class="card__body">${escapeHtml(s.texte)}</p>
      </article>
    `
    )
    .join('');
}

function renderVocabulaire(content) {
  const grid = document.getElementById('home-vocab-grid');
  if (!grid) return;
  const entries = content?.vocabulaire?.entrees || [];
  grid.innerHTML = entries
    .map(
      (e) => `
      <article class="card">
        <h3 class="script-accent vocab-card__word">${escapeHtml(e.mot)}</h3>
        <p class="card__body">${escapeHtml(e.definition)}</p>
      </article>
    `
    )
    .join('');
}

function renderResteConnecte(content) {
  const form = document.getElementById('home-reste-form');
  if (form) {
    const trap = form.querySelector('.field--trap input');
    if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
    initValidatedForm(form, {
      content,
      endpoint: SITE_CONFIG.forms.alertEndpoint,
    });
  }

  const installBtn = document.getElementById('home-pwa-btn');
  const installMsg = document.getElementById('home-pwa-msg');
  if (!installBtn || !installMsg) return;

  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });

  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      return;
    }
    installMsg.hidden = false;
    installMsg.querySelector('span').textContent =
      'Sur Android (Chrome) : menu « Ajouter à l’écran d’accueil ». Sur iPhone (Safari) : bouton Partager puis « Sur l’écran d’accueil ».';
  });
}

initHomePage();
