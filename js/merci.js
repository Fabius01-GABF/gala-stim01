/**
 * Page Merci (Phase 4) : affichage de la commande et du ou des tickets numériques
 * avec numéro unique et QR code généré localement.
 */

import { loadContent, escapeHtml, formatPriceXof } from './content-loader.js';
import { initPageLayout } from './layout.js';
import { getOrderByRef } from './ticketing-store.js';
import { renderQrSvg } from './qrcode.js';

async function initMerciPage() {
  const content = await loadContent('content.json');
  initPageLayout(content, {
    activeId: '',
    pageTitle: 'Confirmation',
    transparentHeader: false,
    showBreadcrumb: true,
  });

  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref') || '';
  const type = params.get('type') || '';

  const order = getOrderByRef(ref);
  const summaryBox = document.getElementById('merci-summary');
  const ticketsList = document.getElementById('merci-tickets-list');
  const emptyBox = document.getElementById('merci-empty');
  const printBtn = document.getElementById('merci-print-btn');

  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  if (type === 'message' && !order) {
    if (summaryBox) {
      summaryBox.hidden = false;
      summaryBox.innerHTML = `
        <h2 class="card__title">Message bien transmis</h2>
        <p class="card__body">Le comité d’organisation a bien reçu votre demande et vous répondra dans les meilleurs délais.</p>
      `;
    }
    return;
  }

  if (!order) {
    if (emptyBox) emptyBox.hidden = false;
    return;
  }

  const devise = content?.billetterie?.devise || 'F CFA';
  const isManual = order.statut === 'en_attente_whatsapp';

  if (summaryBox) {
    summaryBox.hidden = false;
    summaryBox.innerHTML = `
      <div class="card__header">
        <span class="tag ${isManual ? 'tag--a_venir' : 'tag--confirme'}">
          <span class="tag__dot" aria-hidden="true"></span>
          <span>${isManual ? 'En attente de validation WhatsApp' : 'Confirmé (mode simulation)'}</span>
        </span>
        <span class="tag tag--or">${escapeHtml(order.reference)}</span>
      </div>
      <h2 class="card__title">Merci ${escapeHtml(order.buyer?.nom || '')}</h2>
      <p class="card__body">
        Commande enregistrée pour <strong>${escapeHtml(formatPriceXof(order.totalAmount, devise))}</strong>
        (${escapeHtml(order.buyer?.email || '')} · ${escapeHtml(order.buyer?.telephone || '')}).
        ${
          isManual
            ? 'Finalise ton paiement en envoyant ta capture de transfert sur WhatsApp au +229 01 62 38 24 49 avec la référence ci-dessus.'
            : 'Présente le QR code ci-dessous à l’accueil le samedi 19 décembre 2026. Chaque QR code n’est plus transférable après contrôle.'
        }
      </p>
    `;
  }

  if (ticketsList) {
    ticketsList.innerHTML = (order.tickets || [])
      .map((ticket, index) => {
        const color = ['simple', 'binome', 'groupe'].includes(ticket.couleur)
          ? ticket.couleur
          : 'simple';
        const qrSvg = renderQrSvg(ticket.qrPayload, {
          ariaLabel: `QR code du ticket ${ticket.code}`,
        });
        const groupMeta = ticket.groupe
          ? `<p class="text-muted" style="margin: 0.4rem 0 0;"><strong>Responsable :</strong> ${escapeHtml(ticket.groupe.responsable)} · <strong>Participants :</strong> ${escapeHtml((ticket.groupe.membres || []).join(', '))}</p>`
          : '';

        return `
          <article class="digital-ticket digital-ticket--${escapeHtml(color)}">
            <div>
              <div class="card__header" style="margin-bottom: var(--espace-2);">
                <span class="tag tag--or">${escapeHtml(ticket.passNom)} · #${index + 1}</span>
                <span class="tag ${isManual ? 'tag--a_venir' : 'tag--confirme'}">${isManual ? 'À valider' : 'Prêt pour l’entrée'}</span>
              </div>
              <div class="digital-ticket__code">${escapeHtml(ticket.code)}</div>
              <p style="margin: 0.35rem 0 0;">
                <strong>Titulaire :</strong> ${escapeHtml(ticket.titulaire)} (${escapeHtml(ticket.etablissement || '')})
              </p>
              <p class="text-muted" style="margin: 0.25rem 0 0;">
                ${escapeHtml(content?.evenement?.dateAffichage || 'Samedi 19 décembre 2026')} · ${escapeHtml(content?.evenement?.lieu?.valeur || 'Lieu à venir')} · ${escapeHtml(formatPriceXof(ticket.prix, devise))}
              </p>
              ${groupMeta}
            </div>
            <div class="digital-ticket__qr">
              ${qrSvg}
            </div>
          </article>
        `;
      })
      .join('');
  }
}

initMerciPage();
