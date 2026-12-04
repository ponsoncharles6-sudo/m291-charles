# Application

Dossier principal de l'application.

- `design/` : maquettes, éléments graphiques et ressources de design

## Le site

Le site Ponson Cuisson est à la racine du dépôt, en HTML, CSS et JavaScript classiques :

| Fichier | Rôle |
|---|---|
| `index.html` | Les 4 écrans du user flow (liste, création + sélecteur d'ingrédients, fiche, partage), chacun dans une `<section>` |
| `style.css` | Le style « Énergie » (proposition 2, voir `design/critique.md`) |
| `js/app.js` | Charge `data.json` avec `fetch`, gère les 4 états de la liste, affiche le bon écran, calcule les calories, partage et enregistre |

**Ouvrir le site :** dans VS Code, clic droit sur `index.html` → « Open with Live Server » (l'adresse doit commencer par `http://127.0.0.1`), ou ouvrir la version en ligne sur GitHub Pages. En double-clic (`file://`), le navigateur bloque `fetch` : le site affiche alors l'état d'erreur avec ce conseil. Les recettes créées sont enregistrées dans le navigateur (`localStorage`), sans compte ni serveur.

### Les 4 états de la liste (fiche e3-3)

`js/app.js` charge `data.json` avec `fetch()` et injecte les cartes (`<article class="carte">`) dans `<section id="liste-cartes">` :

| État | Quand | Ce qui s'affiche |
|---|---|---|
| Chargement | pendant la requête | « Chargement des recettes en cours... » |
| Succès | `data.json` contient des recettes | une carte par recette (titre, kcal par portion, commune, prix, badge végétarien) |
| Vide | `data.json` vaut `[]` et aucune recette créée | « Aucune recette enregistrée pour le moment. » |
| Erreur | fichier manquant, coupure réseau, JSON invalide ou ouverture en double-clic | alerte rouge avec conseil et bouton « Réessayer » |

Pour tester : remplacer temporairement `data.json` par `[]` (vide), changer le chemin en `"./data-inexistant.json"` dans `js/app.js` (erreur), ou choisir « Slow 3G » dans l'onglet Réseau des DevTools (chargement). Remettre ensuite les fichiers normaux.

### Recherche instantanée et formulaire (fiche e3-4)

- **Recherche en direct** : le champ `<input type="search" id="recherche">` écoute l'événement `input`. À chaque lettre, `recettes.filter()` garde les recettes dont le titre, la commune, les tags ou les ingrédients contiennent le mot tapé (sans tenir compte des majuscules ni des accents). Le tableau `recettes` n'est jamais modifié : le filtre crée une copie temporaire. Champ vide → `.includes("")` vaut `true` → toute la liste revient.
- **Aucun résultat** : le message « Aucune recette trouvée » s'affiche (état vide).
- **Formulaire de contact** (`#form-contact`, sous la liste) : l'écouteur `submit` appelle `event.preventDefault()`, donc la page ne se recharge pas. Si un champ est vide, un message rouge s'affiche sous ce champ ; sinon la confirmation « Merci, votre message a bien été enregistré » apparaît et le formulaire est vidé. Aucun message n'est réellement envoyé (pas de serveur).

Contre-épreuve : taper `tar` (seules les tartes restent), taper `xyz999` (message vide, aucune erreur en console), effacer (toute la liste revient), cliquer « Envoyer » (pas de rechargement).

### Anti-rebond sur la recherche (fiche S12-AV1, parcours avancé)

`exercices/s12/debounce.js` contient la fonction générique `debounce(action, attenteMs)` : chaque frappe annule le minuteur précédent (`clearTimeout`) et en relance un (`setTimeout`). Le filtre ne s'exécute donc qu'une fois, **300 ms après la dernière frappe**, au lieu d'une fois par lettre. Le fichier est chargé dans `index.html` avant `js/app.js`, qui l'applique sur la recherche de recettes et sur la recherche d'ingrédients.
