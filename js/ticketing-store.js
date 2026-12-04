/**
 * Gestion locale du panier, des commandes simulées, de la passerelle (config.js)
 * et de la vérification des tickets — Phase 4.
 * Aucune clé secrète ni donnée sensible n'est stockée dans le code.
 */

import SITE_CONFIG from '../config.js';

const CART_KEY = 'stim_gala_cart_v1';
const ORDERS_KEY = 'stim_gala_orders_v1';
const LAST_ORDER_KEY = 'stim_gala_last_order_v1';

/**
 * Lit les quantités sélectionnées depuis sessionStorage.
 * @returns {{ simple: number, binome: number, groupe: number }}
 */
export function loadCart() {
  const defaults = { simple: 0, binome: 0, groupe: 0 };
  try {
    const raw = sessionStorage.getItem(CART_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const max = SITE_CONFIG.payment.maxPerType || 10;
    return {
      simple: clampInt(parsed.simple, 0, max),
      binome: clampInt(parsed.binome, 0, max),
      groupe: clampInt(parsed.groupe, 0, max),
    };
  } catch {
    return defaults;
  }
}

/**
 * Enregistre les quantités sélectionnées dans sessionStorage.
 * @param {{ simple: number, binome: number, groupe: number }} cart
 */
export function saveCart(cart) {
  const max = SITE_CONFIG.payment.maxPerType || 10;
  const clean = {
    simple: clampInt(cart.simple, 0, max),
    binome: clampInt(cart.binome, 0, max),
    groupe: clampInt(cart.groupe, 0, max),
  };
  try {
    sessionStorage.setItem(CART_KEY, JSON.stringify(clean));
  } catch {
    // Stockage indisponible (navigation privée stricte)
  }
  return clean;
}

/**
 * Calcule le total et les lignes détaillées d'un panier à partir de content.json.
 * @param {{ simple: number, binome: number, groupe: number }} cart
 * @param {object} content
 */
export function computeCartSummary(cart, content) {
  const passes = content?.billetterie?.passes || [];
  const items = [];
  let totalCount = 0;
  let totalAmount = 0;

  passes.forEach((pass) => {
    const qty = clampInt(cart[pass.id], 0, SITE_CONFIG.payment.maxPerType || 10);
    if (qty > 0) {
      const subtotal = qty * Number(pass.prix || 0);
      totalCount += qty;
      totalAmount += subtotal;
      items.push({
        id: pass.id,
        nom: pass.nom,
        prix: Number(pass.prix || 0),
        couleur: pass.couleur || pass.id,
        quantite: qty,
        sousTotal: subtotal,
      });
    }
  });

  return { items, totalCount, totalAmount };
}

function randomCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Crée et persiste localement une commande et ses tickets numériques.
 * @param {object} params
 * @param {object} content
 * @returns {object}
 */
export function createOrderRecord(params, content) {
  const summary = computeCartSummary(params.cart, content);
  const orderRef = `CMD-2026-${randomCode(6)}`;
  const nowIso = new Date().toISOString();
  const isManual = params.paymentMethod === 'whatsapp';

  const tickets = [];
  summary.items.forEach((item) => {
    for (let i = 0; i < item.quantite; i += 1) {
      const code = `STIM-2026-${randomCode(6)}`;
      tickets.push({
        code,
        qrPayload: `${code}|${item.id}|${orderRef}`,
        passId: item.id,
        passNom: item.nom,
        couleur: item.couleur,
        prix: item.prix,
        titulaire: params.buyer.nom,
        telephone: params.buyer.telephone,
        email: params.buyer.email,
        etablissement: params.buyer.etablissement,
        groupe: item.id === 'groupe' ? params.groupInfo || null : null,
        statut: isManual ? 'en_attente_whatsapp' : 'valide',
        utilise: false,
        dateCreation: nowIso,
      });
    }
  });

  const order = {
    reference: orderRef,
    date: nowIso,
    mode: SITE_CONFIG.payment.provider,
    paymentMethod: params.paymentMethod,
    statut: isManual ? 'en_attente_whatsapp' : 'confirme_simulation',
    buyer: params.buyer,
    groupInfo: params.groupInfo || null,
    items: summary.items,
    totalAmount: summary.totalAmount,
    tickets,
  };

  try {
    const existingRaw = localStorage.getItem(ORDERS_KEY);
    const existing = existingRaw ? JSON.parse(existingRaw) : [];
    existing.unshift(order);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(existing.slice(0, 30)));
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Ignorer si localStorage bloqué
  }

  return order;
}

/**
 * Récupère une commande par référence ou la dernière commande créée.
 * @param {string} [ref]
 * @returns {object|null}
 */
export function getOrderByRef(ref = '') {
  try {
    if (ref) {
      const existingRaw = localStorage.getItem(ORDERS_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const found = existing.find((o) => o.reference === ref);
      if (found) return found;
    }
    const lastRaw = sessionStorage.getItem(LAST_ORDER_KEY);
    return lastRaw ? JSON.parse(lastRaw) : null;
  } catch {
    return null;
  }
}

/**
 * Recherche un ticket par son numéro ou contenu de QR code.
 * @param {string} query
 * @returns {{ found: boolean, ticket?: object, order?: object }}
 */
export function verifyTicketLocally(query) {
  const clean = String(query || '').trim().toUpperCase();
  if (!clean) return { found: false };
  const codePart = clean.split('|')[0];

  try {
    const existingRaw = localStorage.getItem(ORDERS_KEY);
    const orders = existingRaw ? JSON.parse(existingRaw) : [];
    for (const order of orders) {
      for (const ticket of order.tickets || []) {
        if (ticket.code.toUpperCase() === codePart || ticket.qrPayload.toUpperCase() === clean) {
          return { found: true, ticket, order };
        }
      }
    }
  } catch {
    return { found: false };
  }
  return { found: false };
}

/**
 * Lance le paiement selon la configuration de config.js (simulation, FedaPay ou KkiaPay).
 * @param {object} orderParams
 * @param {object} content
 * @param {{ simulateFailure?: boolean }} [opts]
 * @returns {Promise<{ ok: boolean, order?: object, error?: string }>}
 */
export async function processPayment(orderParams, content, opts = {}) {
  const provider = SITE_CONFIG.payment.provider;
  const publicKey = SITE_CONFIG.payment.publicKey;

  if (opts.simulateFailure) {
    await wait(750);
    return {
      ok: false,
      error:
        'Échec simulé du paiement Mobile Money : délai d’autorisation expiré. Réessaie ou utilise le paiement manuel via WhatsApp.',
    };
  }

  if ((provider === 'fedapay' || provider === 'kkiapay') && publicKey) {
    // Branchement réel prévu lorsque les scripts FedaPay / KkiaPay et la clé publique sont activés
    if (provider === 'kkiapay' && typeof window.openKkiapayWidget === 'function') {
      return new Promise((resolve) => {
        const summary = computeCartSummary(orderParams.cart, content);
        window.openKkiapayWidget({
          amount: summary.totalAmount,
          key: publicKey,
          sandbox: SITE_CONFIG.payment.mode !== 'live',
          phone: orderParams.buyer.telephone,
          name: orderParams.buyer.nom,
          callback: () => {
            const order = createOrderRecord(orderParams, content);
            resolve({ ok: true, order });
          },
        });
      });
    }

    if (provider === 'fedapay' && window.FedaPay && typeof window.FedaPay.init === 'function') {
      const summary = computeCartSummary(orderParams.cart, content);
      window.FedaPay.init({
        public_key: publicKey,
        transaction: {
          amount: summary.totalAmount,
          description: `Gala de Confraternité des STIM — ${orderParams.buyer.nom}`,
        },
        customer: {
          email: orderParams.buyer.email,
          lastname: orderParams.buyer.nom,
        },
      });
      // Retourne une erreur explicite si aucun webhook serveur n'a encore confirmé
      return {
        ok: false,
        error:
          'La fenêtre FedaPay a été initialisée. En l’absence de webhook serveur, utilise la confirmation manuelle WhatsApp.',
      };
    }

    return {
      ok: false,
      error:
        'La passerelle configurée dans config.js n’est pas encore chargée sur cette page. Utilise le repli WhatsApp.',
    };
  }

  // Mode simulation (par défaut)
  await wait(850);
  const order = createOrderRecord(orderParams, content);
  return { ok: true, order };
}

/**
 * Construit le lien WhatsApp prérempli pour un paiement manuel ou une assistance.
 * @param {object} params
 * @param {object} content
 * @returns {string}
 */
export function buildWhatsappPaymentUrl(params, content) {
  const number = content?.evenement?.contact?.whatsapp || SITE_CONFIG.contact.whatsappNumber;
  const summary = computeCartSummary(params.cart, content);
  const lines = summary.items.map((it) => `- ${it.quantite} x ${it.nom} (${it.sousTotal} F CFA)`);
  const groupText =
    params.cart.groupe > 0 && params.groupInfo
      ? `\nResponsable groupe : ${params.groupInfo.responsable}\nMembres : ${params.groupInfo.membres.join(', ')}`
      : '';

  const message = [
    'Bonjour le comité du Gala de Confraternité des STIM (Édition 1.0),',
    'Je souhaite régler ma commande par paiement manuel :',
    params.buyer?.nom ? `Nom : ${params.buyer.nom}` : '',
    params.buyer?.telephone ? `Téléphone : ${params.buyer.telephone}` : '',
    params.buyer?.email ? `E-mail : ${params.buyer.email}` : '',
    params.buyer?.etablissement ? `Établissement / statut : ${params.buyer.etablissement}` : '',
    lines.length ? `Pass :\n${lines.join('\n')}` : '',
    `Total : ${summary.totalAmount} F CFA`,
    params.reference ? `Référence provisoire : ${params.reference}` : '',
    groupText,
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${encodeURIComponent(number)}?text=${encodeURIComponent(message)}`;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampInt(val, min, max) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}
