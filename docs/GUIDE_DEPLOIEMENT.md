# Guide de déploiement pas à pas

Le site fonctionne en **hébergement statique pur** (aucun serveur applicatif requis, aucun build obligatoire) et est prêt pour **Cloudflare Pages**, **Netlify** ou **Vercel** depuis le dépôt GitHub `https://github.com/Fabius01-GABF/gala-stim01.git`.

---

## 1. Préparatifs avant mise en ligne

1. **Domaine définitif** : remplacer `https://gala-stim.bj` dans `sitemap.xml` et `robots.txt` par votre nom de domaine officiel (`.bj` ou `.com`).
2. **Aperçu WhatsApp (`og:image`)** : pour que WhatsApp, Facebook et X affichent correctement l’image `assets/og/gala-stim-1200x630.jpg`, remplacez l’URL relative `assets/og/gala-stim-1200x630.jpg` par l’URL absolue HTTPS (`https://votre-domaine.bj/assets/og/gala-stim-1200x630.jpg`) dans les balises `<meta property="og:image">` de vos pages HTML.
3. **Services externes (`config.js`)** : renseigner les endpoints de formulaires et la clé publique FedaPay ou KkiaPay (voir `docs/BRANCHEMENT_SERVICES.md`).

---

## 2. Déploiement sur Cloudflare Pages (recommandé, gratuit)

1. Connectez-vous à [dash.cloudflare.com](https://dash.cloudflare.com/) -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Sélectionnez le dépôt `Fabius01-GABF/gala-stim01`, branche `main`.
3. Paramètres de compilation :
   - **Framework preset** : `None`
   - **Build command** : laisser vide
   - **Build output directory** : `.` (ou `/`)
4. Cliquez sur **Save and Deploy**. Les fichiers `_headers` et `_redirects` à la racine sont pris en charge automatiquement (HTTPS, en-têtes de sécurité CSP/HSTS, URLs sans `.html`, page `404.html`).
5. Ajoutez votre domaine personnalisé dans **Custom domains**.

---

## 3. Déploiement sur Netlify

1. Connectez-vous à Netlify -> **Add new site** -> **Import an existing project** -> sélectionnez `gala-stim01`.
2. Laissez **Build command** vide et **Publish directory** à `.`.
3. Déployez : Netlify applique automatiquement `_headers` et `_redirects`.

---

## 4. Déploiement sur Vercel

1. Importez le dépôt `gala-stim01` sur Vercel (**Other** comme preset de framework, aucun build requis).
2. Le fichier `vercel.json` à la racine applique automatiquement les URL propres (`cleanUrls`), les réécritures et les en-têtes de sécurité.

---

## 5. Vérifications post-déploiement

1. Ouvrez `https://votre-domaine/` sur smartphone (`360 px`) et ordinateur (`1440 px`).
2. Testez le partage d’un lien sur WhatsApp : vérifiez l’apparition du titre, de la description et de l’image `1200 × 630`.
3. Testez le générateur `jy-serai.html` avec une photo portrait, une photo paysage et une photo haute définition.
4. Testez un achat complet sur `billetterie.html` jusqu’à `merci.html` et la vérification du numéro généré.
5. Lancez un audit **Lighthouse** mobile sur Chrome DevTools et vérifiez les en-têtes HTTP (`Strict-Transport-Security`, `X-Content-Type-Options`, `Content-Security-Policy`).
6. En cas de maintenance urgente, redirigez temporairement `/` vers `/maintenance.html` dans `_redirects` ou `vercel.json`.
