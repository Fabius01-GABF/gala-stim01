/**
 * Chargeur central du fichier content.json et utilitaires de formatage sécurisé.
 * Tout contenu variable (dates, prix, états « à venir », textes) transite par ce module.
 */

let cachedContentPromise = null;

/**
 * Échappe les caractères spéciaux HTML pour prévenir toute injection.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Résout un chemin pointé (ex. "evenement.lieu.valeur") dans un objet.
 * @param {object} obj
 * @param {string} path
 * @returns {unknown}
 */
export function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    return acc[key];
  }, obj);
}

/**
 * Formate un montant entier en francs CFA (ex. 6000 -> "6 000 F CFA").
 * @param {number} amount
 * @param {string} [currencyLabel='F CFA']
 * @returns {string}
 */
export function formatPriceXof(amount, currencyLabel = 'F CFA') {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '';
  const formatted = Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return `${formatted} ${currencyLabel}`;
}

/**
 * Charge et met en cache le fichier content.json.
 * @param {string} [url='content.json']
 * @returns {Promise<object>}
 */
export function loadContent(url = 'content.json') {
  if (!cachedContentPromise) {
    cachedContentPromise = fetch(url, { headers: { Accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} lors du chargement de ${url}`);
        }
        return response.json();
      })
      .catch((error) => {
        cachedContentPromise = null;
        throw error;
      });
  }
  return cachedContentPromise;
}

/**
 * Hydrate automatiquement tous les éléments porteurs de [data-content]
 * et [data-content-href] / [data-content-alt] à partir de content.json.
 * @param {object} content
 * @param {ParentNode} [root=document]
 */
export function hydrateBindings(content, root = document) {
  const textNodes = root.querySelectorAll('[data-content]');
  textNodes.forEach((node) => {
    const path = node.getAttribute('data-content');
    const val = getByPath(content, path);
    if (typeof val === 'string' || typeof val === 'number') {
      node.textContent = String(val);
    }
  });

  const hrefNodes = root.querySelectorAll('[data-content-href]');
  hrefNodes.forEach((node) => {
    const path = node.getAttribute('data-content-href');
    const val = getByPath(content, path);
    if (typeof val === 'string' && val.length > 0) {
      node.setAttribute('href', val);
    }
  });

  const placeholderNodes = root.querySelectorAll('[data-content-placeholder]');
  placeholderNodes.forEach((node) => {
    const path = node.getAttribute('data-content-placeholder');
    const val = getByPath(content, path);
    if (typeof val === 'string' && val.length > 0) {
      node.setAttribute('placeholder', val);
    }
  });
}
