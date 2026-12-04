/**
 * Page Billetterie (Phase 4) :
 * - Trois grands tickets à encoches et perforation
 * - Fenêtre « Prends tes pass » (compteurs 0..10, total en direct, Mobile Money, repli WhatsApp)
 * - Parcours d'achat en trois étapes (+ formulaire complémentaire pass groupe)
 * - Paiement via config.js (simulation ou passerelle) + repli WhatsApp
 * - Vérification locale d'un ticket et conditions de vente
 */

import SITE_CONFIG from '../config.js';
import { loadContent, escapeHtml, formatPriceXof } from './content-loader.js';
import { initPageLayout } from './layout.js';
import { buildTicketHtml, createDialogController } from './components.js';
import { getIconSvg } from './icons.js';
import {
  loadCart,
  saveCart,
  computeCartSummary,
  processPayment,
  createOrderRecord,
  buildWhatsappPaymentUrl,
  verifyTicketLocally,
} from './ticketing-store.js';

const STATE = {
  content: null,
  cart: { simple: 0, binome: 0, groupe: 0 },
  step: 1,
  buyer: { nom: '', telephone: '', email: '', etablissement: '' },
  groupInfo: { responsable: '', membres: [''] },
  quickDialog: null,
  isPaying: false,
};

async function initBilletteriePage() {
  try {
    const content = await loadContent('content.json');
    STATE.content = content;

    initPageLayout(content, {
      activeId: 'billetterie',
      pageTitle: 'Billetterie',
      transparentHeader: false,
      showBreadcrumb: true,
      hideFloatingTickets: true,
    });

    STATE.cart = loadCart();
    applyUrlPreset();

    renderTicketCards();
    setupQuickPassDialog();
    setupCheckoutStepper();
    renderCounters();
    setupStep2Form();
    setupStep3Payment();
    setupTicketVerifier();
    syncStepUi();
  } catch {
    const errBox = document.getElementById('billetterie-load-error');
    if (errBox) errBox.hidden = false;
  }
}

function applyUrlPreset() {
  const params = new URLSearchParams(window.location.search);
  const preset = params.get('pass');
  if (preset && ['simple', 'binome', 'groupe'].includes(preset)) {
    if ((STATE.cart[preset] || 0) === 0) {
      STATE.cart[preset] = 1;
      STATE.cart = saveCart(STATE.cart);
    }
  }
}

/* --------------------------------------------------------------------------
   1. Trois grands tickets
   -------------------------------------------------------------------------- */

function renderTicketCards() {
  const grid = document.getElementById('billetterie-tickets-grid');
  if (!grid) return;
  const passes = STATE.content?.billetterie?.passes || [];

  grid.innerHTML = passes
    .map((pass) =>
      buildTicketHtml(pass, STATE.content, {
        useButton: true,
        ctaLabel: `Prendre ${pass.nom}`,
      })
    )
    .join('');

  grid.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-ticket-select]');
    if (!btn) return;
    const passId = btn.getAttribute('data-ticket-select');
    if (!['simple', 'binome', 'groupe'].includes(passId)) return;

    if ((STATE.cart[passId] || 0) === 0) {
      STATE.cart[passId] = 1;
      STATE.cart = saveCart(STATE.cart);
      renderCounters();
    }
    if (STATE.quickDialog) {
      STATE.quickDialog.open(btn);
    }
  });
}

/* --------------------------------------------------------------------------
   2. Fenêtre « Prends tes pass »
   -------------------------------------------------------------------------- */

function setupQuickPassDialog() {
  const backdrop = document.getElementById('quick-pass-backdrop');
  const openBtn = document.getElementById('open-quick-pass-btn');
  const goCheckoutBtn = document.getElementById('quick-pass-checkout-btn');
  if (!backdrop) return;

  STATE.quickDialog = createDialogController(backdrop);

  if (openBtn) {
    openBtn.addEventListener('click', () => STATE.quickDialog.open(openBtn));
  }

  if (goCheckoutBtn) {
    goCheckoutBtn.addEventListener('click', () => {
      STATE.quickDialog.close();
      setStep(2);
      const flow = document.getElementById('checkout-flow');
      if (flow) flow.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
}

/* --------------------------------------------------------------------------
   3. Compteurs partagés (fenêtre « Prends tes pass » + Étape 1)
   -------------------------------------------------------------------------- */

function renderCounters() {
  const passes = STATE.content?.billetterie?.passes || [];
  const max = SITE_CONFIG.payment.maxPerType || 10;
  const summary = computeCartSummary(STATE.cart, STATE.content);
  const totalFormatted = formatPriceXof(summary.totalAmount, STATE.content?.billetterie?.devise);

  const buildRowHtml = (pass) => {
    const qty = STATE.cart[pass.id] || 0;
    const unitPrice = pass.prixFormate || formatPriceXof(pass.prix);
    return `
      <div class="qty-row qty-row--${escapeHtml(pass.couleur || pass.id)}">
        <div class="qty-row__info">
          <span class="qty-row__name">${escapeHtml(pass.nom)}</span>
          <span class="qty-row__meta">${escapeHtml(unitPrice)} · ${escapeHtml(pass.personnesLabel || '')}</span>
        </div>
        <div class="counter" role="group" aria-label="Quantité pour ${escapeHtml(pass.nom)}">
          <button
            type="button"
            class="counter__btn"
            data-qty-dec="${escapeHtml(pass.id)}"
            aria-label="Retirer un ${escapeHtml(pass.nom)}"
            ${qty <= 0 ? 'disabled' : ''}
          >−</button>
          <span class="counter__value" aria-live="polite">${qty}</span>
          <button
            type="button"
            class="counter__btn"
            data-qty-inc="${escapeHtml(pass.id)}"
            aria-label="Ajouter un ${escapeHtml(pass.nom)}"
            ${qty >= max ? 'disabled' : ''}
          >+</button>
        </div>
      </div>
    `;
  };

  const rowsHtml = passes.map(buildRowHtml).join('');
  const quickList = document.getElementById('quick-pass-list');
  const step1List = document.getElementById('step1-qty-list');
  if (quickList) quickList.innerHTML = rowsHtml;
  if (step1List) step1List.innerHTML = rowsHtml;

  // Totaux et boutons désactivés à 0
  const quickTotal = document.getElementById('quick-pass-total');
  const step1Total = document.getElementById('step1-total');
  const quickPayBtn = document.getElementById('quick-pass-checkout-btn');
  const quickWaBtn = document.getElementById('quick-pass-wa-btn');
  const step1NextBtn = document.getElementById('step1-next-btn');

  if (quickTotal) quickTotal.textContent = totalFormatted;
  if (step1Total) step1Total.textContent = totalFormatted;
  if (quickPayBtn) quickPayBtn.disabled = summary.totalCount === 0;
  if (step1NextBtn) step1NextBtn.disabled = summary.totalCount === 0;

  if (quickWaBtn) {
    quickWaBtn.href = buildWhatsappPaymentUrl({ cart: STATE.cart, buyer: STATE.buyer }, STATE.content);
    quickWaBtn.setAttribute('aria-disabled', summary.totalCount === 0 ? 'true' : 'false');
    quickWaBtn.classList.toggle('is-disabled', summary.totalCount === 0);
  }

  // Affichage conditionnel du sous-formulaire pass groupe
  const groupBox = document.getElementById('group-pass-box');
  if (groupBox) {
    groupBox.hidden = STATE.cart.groupe <= 0;
  }

  renderStep3Summary();
}

function handleCounterClick(event) {
  const incBtn = event.target.closest('[data-qty-inc]');
  const decBtn = event.target.closest('[data-qty-dec]');
  const max = SITE_CONFIG.payment.maxPerType || 10;

  if (incBtn) {
    const id = incBtn.getAttribute('data-qty-inc');
    STATE.cart[id] = Math.min(max, (STATE.cart[id] || 0) + 1);
    STATE.cart = saveCart(STATE.cart);
    renderCounters();
  } else if (decBtn) {
    const id = decBtn.getAttribute('data-qty-dec');
    STATE.cart[id] = Math.max(0, (STATE.cart[id] || 0) - 1);
    STATE.cart = saveCart(STATE.cart);
    renderCounters();
  }
}

/* --------------------------------------------------------------------------
   4. Parcours d'achat en 3 étapes
   -------------------------------------------------------------------------- */

function setupCheckoutStepper() {
  document.getElementById('quick-pass-list')?.addEventListener('click', handleCounterClick);
  document.getElementById('step1-qty-list')?.addEventListener('click', handleCounterClick);

  document.getElementById('step1-next-btn')?.addEventListener('click', () => {
    const summary = computeCartSummary(STATE.cart, STATE.content);
    if (summary.totalCount > 0) setStep(2);
  });

  document.getElementById('step2-prev-btn')?.addEventListener('click', () => setStep(1));
  document.getElementById('step3-prev-btn')?.addEventListener('click', () => setStep(2));

  document.querySelectorAll('[data-step-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.getAttribute('data-step-jump'));
      const summary = computeCartSummary(STATE.cart, STATE.content);
      if (target === 1) setStep(1);
      else if (target === 2 && summary.totalCount > 0) setStep(2);
      else if (target === 3 && summary.totalCount > 0 && validateStep2(false)) setStep(3);
    });
  });
}

function setStep(stepNum) {
  STATE.step = stepNum;
  syncStepUi();
}

function syncStepUi() {
  [1, 2, 3].forEach((n) => {
    const panel = document.getElementById(`step-panel-${n}`);
    const btn = document.querySelector(`[data-step-jump="${n}"]`);
    if (panel) panel.hidden = n !== STATE.step;
    if (btn) {
      btn.classList.toggle('is-active', n === STATE.step);
      btn.classList.toggle('is-done', n < STATE.step);
      btn.setAttribute('aria-current', n === STATE.step ? 'step' : 'false');
    }
  });
  if (STATE.step === 3) renderStep3Summary();
}

/* --------------------------------------------------------------------------
   5. Étape 2 : Formulaire acheteur + Formulaire complémentaire Pass groupe
   -------------------------------------------------------------------------- */

function setupStep2Form() {
  const form = document.getElementById('checkout-buyer-form');
  const addMemberBtn = document.getElementById('group-add-member-btn');
  const membersList = document.getElementById('group-members-list');
  const sameAsBuyerCheck = document.getElementById('group-same-as-buyer');
  const groupRespInput = document.getElementById('group-responsable');

  if (!form) return;

  const trapInput = form.querySelector('.field--trap input');
  if (trapInput) trapInput.name = SITE_CONFIG.forms.honeypotFieldName;

  renderGroupMembersInputs();

  if (addMemberBtn) {
    addMemberBtn.addEventListener('click', () => {
      if (STATE.groupInfo.membres.length >= 20) return;
      STATE.groupInfo.membres.push('');
      renderGroupMembersInputs();
    });
  }

  if (membersList) {
    membersList.addEventListener('input', (e) => {
      const input = e.target.closest('[data-member-index]');
      if (!input) return;
      const idx = Number(input.getAttribute('data-member-index'));
      STATE.groupInfo.membres[idx] = input.value;
    });

    membersList.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-member-remove]');
      if (!rm) return;
      const idx = Number(rm.getAttribute('data-member-remove'));
      if (STATE.groupInfo.membres.length > 1) {
        STATE.groupInfo.membres.splice(idx, 1);
        renderGroupMembersInputs();
      }
    });
  }

  if (sameAsBuyerCheck && groupRespInput) {
    sameAsBuyerCheck.addEventListener('change', () => {
      if (sameAsBuyerCheck.checked) {
        const buyerName = document.getElementById('buyer-nom')?.value.trim() || '';
        if (buyerName) groupRespInput.value = buyerName;
      }
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const trap = form.querySelector(`[name="${SITE_CONFIG.forms.honeypotFieldName}"]`);
    if (trap && trap.value.trim() !== '') return;

    if (validateStep2(true)) {
      setStep(3);
    }
  });
}

function renderGroupMembersInputs() {
  const list = document.getElementById('group-members-list');
  if (!list) return;

  list.innerHTML = STATE.groupInfo.membres
    .map(
      (val, idx) => `
      <div class="group-member-row">
        <input
          type="text"
          class="input"
          data-member-index="${idx}"
          value="${escapeHtml(val)}"
          placeholder="Prénom et nom du membre ${idx + 1}"
          aria-label="Prénom et nom du membre ${idx + 1}"
        />
        ${
          STATE.groupInfo.membres.length > 1
            ? `<button type="button" class="btn btn--ghost btn--sm" data-member-remove="${idx}" aria-label="Retirer le membre ${idx + 1}">Retirer</button>`
            : ''
        }
      </div>
    `
    )
    .join('');
}

function validateStep2(showErrors = true) {
  const msgs = STATE.content?.messagesUi?.validation || {};
  const nomEl = document.getElementById('buyer-nom');
  const telEl = document.getElementById('buyer-tel');
  const emailEl = document.getElementById('buyer-email');
  const etabEl = document.getElementById('buyer-etablissement');
  const cgvEl = document.getElementById('buyer-cgv');
  const respEl = document.getElementById('group-responsable');

  const setFieldErr = (el, message) => {
    if (!el) return;
    if (showErrors) {
      el.setAttribute('aria-invalid', message ? 'true' : 'false');
      const errSpan = el.closest('.field')?.querySelector('.field__error');
      if (errSpan) errSpan.textContent = message || '';
    }
  };

  let valid = true;
  let firstBad = null;

  const nom = nomEl?.value.trim() || '';
  if (!nom) {
    valid = false;
    firstBad = firstBad || nomEl;
    setFieldErr(nomEl, msgs.requis || 'Ce champ est obligatoire.');
  } else {
    setFieldErr(nomEl, '');
  }

  const tel = telEl?.value.trim() || '';
  if (!tel) {
    valid = false;
    firstBad = firstBad || telEl;
    setFieldErr(telEl, msgs.requis || 'Ce champ est obligatoire.');
  } else if (!/^\+?[0-9\s().-]{8,20}$/.test(tel)) {
    valid = false;
    firstBad = firstBad || telEl;
    setFieldErr(telEl, msgs.telephoneInvalide || 'Numéro de téléphone invalide.');
  } else {
    setFieldErr(telEl, '');
  }

  const email = emailEl?.value.trim() || '';
  if (!email) {
    valid = false;
    firstBad = firstBad || emailEl;
    setFieldErr(emailEl, msgs.requis || 'Ce champ est obligatoire.');
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    valid = false;
    firstBad = firstBad || emailEl;
    setFieldErr(emailEl, msgs.emailInvalide || 'Adresse e-mail invalide.');
  } else {
    setFieldErr(emailEl, '');
  }

  const etab = etabEl?.value.trim() || '';
  if (!etab) {
    valid = false;
    firstBad = firstBad || etabEl;
    setFieldErr(etabEl, msgs.requis || 'Sélectionne un établissement ou statut.');
  } else {
    setFieldErr(etabEl, '');
  }

  if (cgvEl && !cgvEl.checked) {
    valid = false;
    firstBad = firstBad || cgvEl;
    setFieldErr(cgvEl, msgs.consentementRequis || 'Veuillez accepter les conditions de vente.');
  } else {
    setFieldErr(cgvEl, '');
  }

  // Validation pass groupe si sélectionné
  if (STATE.cart.groupe > 0) {
    const resp = respEl?.value.trim() || '';
    if (!resp) {
      valid = false;
      firstBad = firstBad || respEl;
      setFieldErr(respEl, 'Indique le nom du responsable du groupe.');
    } else {
      setFieldErr(respEl, '');
    }

    const cleanMembers = STATE.groupInfo.membres.map((m) => m.trim()).filter(Boolean);
    const membersErrEl = document.getElementById('group-members-error');
    if (cleanMembers.length === 0) {
      valid = false;
      if (showErrors && membersErrEl) {
        membersErrEl.textContent = 'Ajoute au moins le nom d’un participant pour le pass groupe.';
      }
    } else if (membersErrEl) {
      membersErrEl.textContent = '';
    }

    if (valid) {
      STATE.groupInfo.responsable = resp;
      STATE.groupInfo.membres = cleanMembers;
    }
  }

  if (valid) {
    STATE.buyer = { nom, telephone: tel, email, etablissement: etab };
  } else if (showErrors && firstBad) {
    firstBad.focus();
  }

  return valid;
}

/* --------------------------------------------------------------------------
   6. Étape 3 : Paiement via config.js et repli WhatsApp
   -------------------------------------------------------------------------- */

function renderStep3Summary() {
  const box = document.getElementById('step3-summary');
  const waBtn = document.getElementById('step3-wa-manual-btn');
  if (!box) return;

  const summary = computeCartSummary(STATE.cart, STATE.content);
  const devise = STATE.content?.billetterie?.devise || 'F CFA';

  const linesHtml = summary.items
    .map(
      (it) =>
        `<li><span>${it.quantite} × ${escapeHtml(it.nom)}</span><strong>${escapeHtml(formatPriceXof(it.sousTotal, devise))}</strong></li>`
    )
    .join('');

  const groupHtml =
    STATE.cart.groupe > 0 && STATE.groupInfo.responsable
      ? `<p class="text-muted" style="margin: 0;"><strong>Pass groupe :</strong> responsable ${escapeHtml(STATE.groupInfo.responsable)} (${escapeHtml(STATE.groupInfo.membres.join(', '))})</p>`
      : '';

  box.innerHTML = `
    <div class="card">
      <div class="card__header">
        <h3 class="card__title">Récapitulatif de commande</h3>
        <span class="tag tag--or">${escapeHtml(formatPriceXof(summary.totalAmount, devise))}</span>
      </div>
      <p class="text-muted" style="margin: 0;">
        <strong>Acheteur :</strong> ${escapeHtml(STATE.buyer.nom || 'À renseigner')} ·
        ${escapeHtml(STATE.buyer.telephone || '')} ·
        ${escapeHtml(STATE.buyer.email || '')}
        ${STATE.buyer.etablissement ? `(${escapeHtml(STATE.buyer.etablissement)})` : ''}
      </p>
      ${groupHtml}
      <ul class="list-reset" style="display:flex; flex-direction:column; gap:0.35rem;">
        ${linesHtml}
      </ul>
    </div>
  `;

  if (waBtn) {
    waBtn.href = buildWhatsappPaymentUrl(
      { cart: STATE.cart, buyer: STATE.buyer, groupInfo: STATE.groupInfo },
      STATE.content
    );
  }
}

function setupStep3Payment() {
  const payBtn = document.getElementById('step3-pay-btn');
  const failTestBtn = document.getElementById('step3-fail-sim-btn');
  const waManualBtn = document.getElementById('step3-wa-manual-btn');
  const modeNote = document.getElementById('payment-gateway-mode-note');

  if (modeNote) {
    const provider = SITE_CONFIG.payment.provider;
    modeNote.textContent =
      provider === 'simulation'
        ? 'Mode simulation actif (config.js) : le paiement génère un ticket de test local sans débit bancaire.'
        : `Passerelle configurée : ${provider.toUpperCase()} (${SITE_CONFIG.payment.mode}).`;
  }

  if (failTestBtn) {
    failTestBtn.hidden = SITE_CONFIG.payment.provider !== 'simulation';
  }

  async function executePayment(simulateFailure = false) {
    if (STATE.isPaying) return;
    const summary = computeCartSummary(STATE.cart, STATE.content);
    if (summary.totalCount === 0) {
      setStep(1);
      return;
    }

    const method =
      document.querySelector('input[name="payment_method"]:checked')?.value || 'momo';

    if (method === 'whatsapp' && !simulateFailure) {
      handleManualWhatsappOrder();
      return;
    }

    const statusBox = document.getElementById('step3-status');
    STATE.isPaying = true;
    if (payBtn) {
      payBtn.disabled = true;
      payBtn.setAttribute('aria-busy', 'true');
      payBtn.textContent = 'Traitement du paiement en cours…';
    }
    if (failTestBtn) failTestBtn.disabled = true;
    if (statusBox) statusBox.hidden = true;

    const result = await processPayment(
      {
        cart: STATE.cart,
        buyer: STATE.buyer,
        groupInfo: STATE.groupInfo,
        paymentMethod: method,
      },
      STATE.content,
      { simulateFailure }
    );

    STATE.isPaying = false;
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.removeAttribute('aria-busy');
      payBtn.textContent = 'Confirmer et payer';
    }
    if (failTestBtn) failTestBtn.disabled = false;

    if (result.ok && result.order) {
      saveCart({ simple: 0, binome: 0, groupe: 0 });
      window.location.href = `${SITE_CONFIG.payment.confirmationPage}?ref=${encodeURIComponent(result.order.reference)}`;
    } else if (statusBox) {
      statusBox.hidden = false;
      statusBox.className = 'notice notice--error';
      statusBox.innerHTML = `${getIconSvg('alert')}<span>${escapeHtml(result.error || 'Paiement refusé.')}</span>`;
    }
  }

  function handleManualWhatsappOrder() {
    const order = createOrderRecord(
      {
        cart: STATE.cart,
        buyer: STATE.buyer,
        groupInfo: STATE.groupInfo,
        paymentMethod: 'whatsapp',
      },
      STATE.content
    );
    const waUrl = buildWhatsappPaymentUrl(
      {
        cart: STATE.cart,
        buyer: STATE.buyer,
        groupInfo: STATE.groupInfo,
        reference: order.reference,
      },
      STATE.content
    );
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    saveCart({ simple: 0, binome: 0, groupe: 0 });
    window.location.href = `${SITE_CONFIG.payment.confirmationPage}?ref=${encodeURIComponent(order.reference)}`;
  }

  if (payBtn) {
    payBtn.addEventListener('click', () => executePayment(false));
  }

  if (failTestBtn) {
    failTestBtn.addEventListener('click', () => executePayment(true));
  }

  if (waManualBtn) {
    waManualBtn.addEventListener('click', (e) => {
      e.preventDefault();
      handleManualWhatsappOrder();
    });
  }
}

/* --------------------------------------------------------------------------
   7. Vérification d'un ticket
   -------------------------------------------------------------------------- */

function setupTicketVerifier() {
  const form = document.getElementById('ticket-verifier-form');
  const input = document.getElementById('verify-ticket-code');
  const resultBox = document.getElementById('verify-ticket-result');
  if (!form || !input || !resultBox) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = input.value.trim();
    const errEl = form.querySelector('.field__error');

    if (!query) {
      input.setAttribute('aria-invalid', 'true');
      if (errEl) errEl.textContent = 'Saisis un numéro de ticket ou le texte du QR code.';
      input.focus();
      return;
    }

    input.setAttribute('aria-invalid', 'false');
    if (errEl) errEl.textContent = '';

    const res = verifyTicketLocally(query);
    resultBox.hidden = false;

    if (res.found && res.ticket) {
      const t = res.ticket;
      const isPending = t.statut === 'en_attente_whatsapp';
      resultBox.className = `notice ${isPending ? '' : 'notice--success'}`.trim();
      resultBox.innerHTML = `
        ${getIconSvg(isPending ? 'clock' : 'check')}
        <div>
          <strong>${escapeHtml(t.code)} — ${isPending ? 'En attente de validation WhatsApp' : 'Ticket valide (simulation locale)'}</strong><br />
          <span>Titulaire : ${escapeHtml(t.titulaire)} · Formule : ${escapeHtml(t.passNom)} · État entrée : ${t.utilise ? 'Déjà scanné' : 'Non utilisé'}</span>
        </div>
      `;
    } else {
      resultBox.className = 'notice notice--error';
      resultBox.innerHTML = `
        ${getIconSvg('alert')}
        <span>Aucun ticket correspondant trouvé dans la session locale pour «&nbsp;${escapeHtml(query)}&nbsp;». Vérifie le numéro ou contacte le +229 01 62 38 24 49.</span>
      `;
    }
  });
}

initBilletteriePage();
