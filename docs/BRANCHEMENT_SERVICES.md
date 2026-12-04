# Documentation du branchement des services externes

Toutes les intégrations externes du site sont centralisées dans `config.js` (aucun secret ou clé privée dans le code client).

## 1. Formulaires (Contact, Alertes, Partenariat, Repli commande)

Par défaut, `SITE_CONFIG.forms.mode` vaut `'simulation'` : les champs sont validés en français côté navigateur et le champ piège anti-spam (`site_web_verification`) est vérifié sans appel réseau.

Pour activer l’envoi réel vers un service externe (Formspree, Web3Forms, Make, n8n ou Google Apps Script) :

1. Créer les points de terminaison HTTPS (`POST` acceptant `Content-Type: application/json`).
2. Dans `config.js`, renseigner :
   - `forms.contactEndpoint`
   - `forms.alertEndpoint`
   - `forms.partnerEndpoint`
   - `forms.orderFallbackEndpoint` (facultatif pour journaliser les commandes manuelles WhatsApp dans une feuille de calcul partagée)
3. Passer `forms.mode` à `'webhook'`.

## 2. Passerelle de paiement locale (FedaPay ou KkiaPay)

Par défaut, `SITE_CONFIG.payment.provider` vaut `'simulation'`. Le parcours en trois étapes de `billetterie.html` génère un ticket numérique local sur `merci.html` sans débit réel, et permet de tester l’état d’échec avec le bouton dédié.

### Activer KkiaPay

1. Ajouter le script officiel KkiaPay dans `<head>` de `billetterie.html` :
   ```html
   <script src="https://cdn.kkiapay.me/k.js"></script>
   ```
2. Dans `config.js` :
   - `payment.provider = 'kkiapay'`
   - `payment.mode = 'sandbox'` (pour tests) puis `'live'` (production)
   - `payment.publicKey = '<CLE_PUBLIQUE_KKIAPAY>'` (uniquement la clé publique, jamais la clé secrète).

### Activer FedaPay

1. Ajouter le script Checkout.js officiel FedaPay dans `billetterie.html`.
2. Dans `config.js` :
   - `payment.provider = 'fedapay'`
   - `payment.mode = 'sandbox'` puis `'live'`
   - `payment.publicKey = '<CLE_PUBLIQUE_FEDAPAY>'`
3. Pour un contrôle d’entrée en volume avec signature serveur des QR codes, configurer un endpoint de webhook côté serveur (Netlify Functions, Cloudflare Workers ou Vercel) qui vérifie la signature avec la clé secrète stockée dans les variables d’environnement de l’hébergeur.

## 3. Repli manuel via WhatsApp

En l’absence de passerelle ou de serveur, le repli manuel WhatsApp reste actif (`payment.manualWhatsappFallback: true`) et génère automatiquement un message prérempli vers `contact.whatsappNumber` (`2290162382449`) avec la référence, le détail des pass, la liste éventuelle des membres du pass groupe et le montant total en F CFA.
