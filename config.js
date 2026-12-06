/**
 * Configuration centralisée du site du Gala de Confraternité des STIM (Édition 1.0).
 * Point d'entrée unique pour les services externes, la passerelle de paiement et les options.
 * Aucun secret ou clé privée ne doit être placé dans ce fichier.
 */

export const SITE_CONFIG = Object.freeze({
  site: {
    name: 'Gala de Confraternité des STIM',
    edition: '1.0',
    locale: 'fr-BJ',
    baseUrl: '',
    defaultTitle: 'Gala de Confraternité des STIM, Édition 1.0 · 19 décembre 2026',
  },

  contact: {
    phoneDisplay: '+229 01 62 38 24 49',
    phoneHref: 'tel:+2290162382449',
    whatsappNumber: '2290162382449',
    email: '',
    responseHours: 'Lundi au samedi, 09 h 00 à 19 h 00 (WAT)',
  },

  forms: {
    /**
     * Mode 'simulation' tant que le service externe (Formspree, Web3Forms, Google Apps Script ou API)
     * n'est pas renseigné. Passer à 'webhook' une fois les URL configurées.
     */
    mode: 'simulation',
    contactEndpoint: '',
    alertEndpoint: '',
    partnerEndpoint: '',
    orderFallbackEndpoint: '',
    honeypotFieldName: 'site_web_verification',
    timeoutMs: 10000,
  },

  payment: {
    /**
     * Passerelles locales prévues : 'fedapay' | 'kkiapay' | 'simulation'.
     * Renseigner publicKey et passer mode à 'live' ou 'sandbox' après validation du comité.
     */
    provider: 'simulation',
    mode: 'simulation',
    publicKey: '',
    currency: 'XOF',
    maxPerType: 10,
    manualWhatsappFallback: true,
    confirmationPage: 'merci.html',
  },

  generator: {
    templatePath: 'assets/affiches/J_Y_SERAI.jpg?v=2',
    outputSize: 1080,
    storyWidth: 1080,
    storyHeight: 1920,
    maxInputDimension: 2000,
    maxFileSizeBytes: 15 * 1024 * 1024,
  },

  features: {
    showLoader: true,
    loaderMaxDurationMs: 1200,
    enableAmbientAudio: false,
    showShopTeaser: false,
    showArchives: false,
    cookielessUtmTracking: true,
  },
});

export default SITE_CONFIG;
