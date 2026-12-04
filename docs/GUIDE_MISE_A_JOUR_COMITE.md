# Guide de mise à jour du comité (sans toucher au code)

Toutes les informations variables du site vivent dans le fichier unique `content.json` à la racine du projet. Après toute modification, vérifiez que la syntaxe JSON reste valide (guillemets doubles `"` et virgules entre éléments) puis poussez sur GitHub.

---

## 1. Annoncer le lieu officiel et activer la carte OpenStreetMap

Ouvrez `content.json` et modifiez la section `"evenement" -> "lieu"` :

1. Passez `"statut"` de `"a_venir"` à `"confirme"`.
2. Remplacez `"valeur": "Lieu à venir"` par le nom de la salle (ex. `"Palais des Congrès, Cotonou"`).
3. Renseignez `"adresse"` et `"coordonnees": { "lat": 6.352, "lon": 2.405 }` avec la latitude et la longitude exactes.
4. Mettez aussi à jour `"navigation" -> "rappelBarre"` (ex. `"19 déc. 2026 · Cotonou"`) et `"infosCles"` (bloc `id: "lieu"`).

Dès que `"statut"` vaut `"confirme"` et `"coordonnees"` est renseigné, la page `lieu.html` masque automatiquement la carte « Lieu à venir » et affiche la carte OpenStreetMap sans clé API.

---

## 2. Confirmer l’heure et le programme détaillé

Dans `content.json` -> `"programme"` :

1. Passez `"statut"` de `"a_venir"` à `"confirme"`.
2. Dans `"tempsForts"` (ou `"creneaux"`), changez `"statut"` de `"bientot"` à `"confirme"`, renseignez `"horaire"` (ex. `"20 h 00 — 21 h 00"`) et le détail exact.
3. Mettez à jour `"evenement" -> "heure"` (`"statut": "confirme"`, `"valeur": "Ouverture des portes à ..."`).

---

## 3. Modifier un prix, le nombre de personnes du pass groupe ou les inclusions

Dans `content.json` -> `"billetterie" -> "passes"` :

- Chaque formule (`"simple"`, `"binome"`, `"groupe"`) contient `"prix"` (nombre entier utilisé dans les calculs), `"prixFormate"`, `"personnesIncluses"`, `"personnesLabel"` et `"inclusions"` (liste de lignes).
- Dès que le nombre de personnes du pass groupe est fixé, remplacez `"personnesIncluses": null` par le chiffre exact et mettez à jour `"personnesLabel"`.
- Mettez aussi à jour le JSON-LD `Event` dans `index.html` si un tarif change.

---

## 4. Ajouter un membre du comité d’organisation

1. Déposez la photo carrée optimisée en WebP (`<= 600 px` de côté) dans `assets/images/comite/`.
2. Dans `content.json` -> `"comite"`, passez `"statut"` à `"confirme"` et ajoutez un objet dans `"membres"` :

```json
{
  "nom": "Prénom Nom",
  "fonction": "Président du comité",
  "pole": "Présidence",
  "entite": "ENSTP",
  "filiere": "Génie Civil",
  "photo": "assets/images/comite/prenom-nom.webp"
}
```

Tant que `"membres"` est vide (`[]`), le site affiche automatiquement « Liste bientôt publiée ». Dès le premier membre ajouté, la grille en bichromie bordeaux apparaît.

---

## 5. Ajouter un sponsor et compléter la fiche FEUA

Dans `content.json` -> `"sponsors"` :

- **Lien Facebook de la FEUA** : dans `"confirmes"[0]`, renseignez `"lienFacebook": "https://facebook.com/..."` et passez `"lienFacebookStatut"` à `"confirme"`.
- **Nouveau sponsor** : déposez le logo dans `assets/logos/` et ajoutez un objet dans `"confirmes"` avec `"niveau"` parmi `"principal"`, `"or"`, `"argent"`, `"partenaires"`, `"medias"`.
- Les emplacements « Votre logo ici » disparaissent automatiquement au fur et à mesure que la liste `"confirmes"` se remplit.

---

## 6. Confirmer le 4e établissement et les réseaux sociaux

- Dans `"etablissements" -> "liste"`, mettez à jour l’entrée `id: "quatrieme-etablissement"` (`sigle`, `nomComplet`, `"statut": "confirme"`, `lienOfficiel`).
- Renseignez `"evenement" -> "contact" -> "email"` et activez `"creditConceptionValide": true` dans `"meta"` si le comité valide la mention de conception.
