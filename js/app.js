// =====================================================
// Ponson Cuisson — script du site (module M291)
// 1. index.html contient la liaison : <script src="js/app.js"></script> avant </body>
// 2. Les recettes sont lues dans data.json avec fetch(), et la liste
//    pilote les 4 états de l'interface : Chargement, Succès, Vide, Erreur (fiche e3-3).
// 3. Pas de framework : DOM pur et asynchrone.
// Les écrans sont écrits dans index.html ; ce script affiche le bon écran,
// remplit les listes et calcule les calories selon les règles du brief.
// =====================================================

// ---------- Variables ----------

let etatDonnees = 'chargement'; // 'chargement' | 'ok' | 'erreur'
let recettes = [];          // recettes de départ (data.json) + mes recettes
let ingredientsDispo = [];  // liste fixe d'ingrédients { nom, kcalPour100g }
let brouillon = [];         // ingrédients de la recette en cours de création
let ingredientChoisi = null;
let recetteAffichee = null;

const CLE_STOCKAGE = 'ponsonCuisson.mesRecettes';


// ---------- Calculs (brief, section 8) ----------

// Calories d'un ingrédient = quantité (g) ÷ 100 × kcal pour 100 g
function kcalIngredient(ingredient) {
  return ingredient.quantiteG / 100 * ingredient.kcalPour100g;
}

// Total du plat = somme des ingrédients (arrondi seulement à la fin)
function totalPlat(ingredients) {
  let total = 0;
  for (const ingredient of ingredients) {
    total = total + kcalIngredient(ingredient);
  }
  return total;
}

// 2691 -> "2 691"
function formater(nombre) {
  return Math.round(nombre).toLocaleString('fr-FR');
}

// "8 portions", "1 portion"
function portionsTexte(n) {
  return n + (n > 1 ? ' portions' : ' portion');
}

// Minuscules sans accents : "Gruyère" se trouve en tapant "gruyere"
function simplifier(texte) {
  return texte.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Évite que du texte tapé par l'utilisateur soit lu comme du HTML
function proteger(texte) {
  const div = document.createElement('div');
  div.textContent = texte;
  return div.innerHTML;
}


// ---------- Navigation entre les écrans ----------

function afficherEcran(id) {
  for (const ecran of document.querySelectorAll('.ecran')) {
    ecran.hidden = true;
  }
  document.getElementById(id).hidden = false;
  window.scrollTo(0, 0);
}


// ---------- Mes recettes (enregistrées dans le navigateur) ----------

function lireMesRecettes() {
  try {
    return JSON.parse(localStorage.getItem(CLE_STOCKAGE)) || [];
  } catch (erreur) {
    return [];
  }
}

function sauverMesRecettes() {
  const mesRecettes = recettes.filter((r) => r.mienne);
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(mesRecettes));
  } catch (erreur) {
    console.warn("Impossible d'enregistrer dans le navigateur");
  }
}


// ---------- Chargement de data.json : les 4 états (fiche e3-3) ----------

async function chargerRecettes() {
  const conteneur = document.getElementById('liste-cartes');
  if (!conteneur) return;

  // État 1 — Chargement (Loading)
  etatDonnees = 'chargement';
  document.getElementById('compteur').textContent = '';
  // Skeleton (s13) : des cartes grises qui pulsent à la place du texte « Chargement… ».
  // Le texte reste lisible par les lecteurs d'écran (classe lecteur-ecran).
  conteneur.innerHTML = `
    <div class='etat-chargement' role='status'>
      <span class='lecteur-ecran'>Chargement des recettes en cours...</span>
      ${"<div class='skeleton-carte' aria-hidden='true'><span class='skeleton-ligne'></span><span class='skeleton-ligne courte'></span></div>".repeat(4)}
    </div>`;

  try {
    const reponse = await fetch('./data.json');
    if (!reponse.ok) {
      throw new Error('Erreur réseau : code HTTP ' + reponse.status);
    }
    const donnees = await reponse.json();
    const recettesDepart = Array.isArray(donnees) ? donnees : [];

    recettes = [...lireMesRecettes(), ...recettesDepart];
    construireIngredients();
    etatDonnees = 'ok';

    // État 3 — Vide (Empty) ou État 2 — Succès (Success) : décidé dans afficherListe()
    afficherListe();
  } catch (erreur) {
    // État 4 — Erreur (Error)
    etatDonnees = 'erreur';
    console.error('Détail technique :', erreur);
    conteneur.innerHTML = `
      <div class='etat-erreur' role='alert'>
        <p><strong>⚠️ Impossible de charger les recettes.</strong></p>
        <p>Vérifie ta connexion puis rafraîchis la page.
        Si tu as ouvert index.html par un double-clic, lance le site avec Live Server (VS Code)
        ou ouvre la version en ligne.</p>
        <button id='btn-reessayer' class='bouton-contour' type='button'>Réessayer</button>
      </div>`;
    document.getElementById('btn-reessayer').addEventListener('click', chargerRecettes);
  }
}

// Liste fixe des ingrédients, construite à partir des recettes
function construireIngredients() {
  ingredientsDispo = [];
  for (const recette of recettes) {
    for (const ingredient of recette.ingredients) {
      if (!ingredientsDispo.some((i) => i.nom === ingredient.nom)) {
        ingredientsDispo.push({ nom: ingredient.nom, kcalPour100g: ingredient.kcalPour100g });
      }
    }
  }
  ingredientsDispo.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}


// ---------- Écran 1 : liste des recettes (cartes) ----------

function afficherListe() {
  const conteneur = document.getElementById('liste-cartes');
  if (etatDonnees !== 'ok') return; // on garde le message de chargement ou d'erreur

  const recherche = simplifier(document.getElementById('recherche').value.trim());
  const vegetarienSeulement = document.getElementById('filtre-vegetarien').checked;
  const compteur = document.getElementById('compteur');

  // État 3 — Vide (Empty) : la collection ne contient aucune recette
  if (recettes.length === 0) {
    compteur.textContent = '';
    conteneur.innerHTML = "<p class='etat-vide'>Aucune recette enregistrée pour le moment. Crée la première avec « Nouvelle recette ».</p>";
    return;
  }

  const resultats = recettes.filter((recette) => {
    if (vegetarienSeulement && !recette.estVegetarien) return false;
    // On cherche dans le titre, la commune, les tags et les ingrédients (fiche e3-4)
    const texte = (recette.titre + ' ' + (recette.commune || '') + ' ' +
      (recette.tags || []).join(' ') + ' ' +
      recette.ingredients.map((i) => i.nom).join(' '));
    return simplifier(texte).includes(recherche);
  });

  compteur.textContent = resultats.length + ' recette(s)';

  if (resultats.length === 0) {
    conteneur.innerHTML = "<p class='etat-vide'>Aucune recette trouvée. Essaie un autre mot ou retire le filtre.</p>";
    return;
  }

  // État 2 — Succès (Success) : génération et injection des cartes
  conteneur.innerHTML = resultats.map(function (recette, index) {
    const infos = recette.mienne
      ? 'Ma recette · ' + portionsTexte(recette.portions)
      : recette.commune + ' · ' + recette.prixMoyen.toFixed(2) + ' CHF / portion';
    const badge = recette.estVegetarien ? "<span class='badge'>Végétarien</span>" : '';
    return `
      <article class="carte" tabindex="0" data-index="${index}">
        <div>
          <h3>${proteger(recette.titre)}</h3>
          <p class="kcal"><b>${formater(recette.kcalParPortion)}</b> kcal / portion</p>
          <p class="commune">${proteger(infos)} ${badge}</p>
        </div>
        <span class="fleche" aria-hidden="true">›</span>
      </article>`;
  }).join('');

  // Un clic (ou Entrée) sur une carte ouvre la fiche recette
  for (const carte of conteneur.querySelectorAll('.carte')) {
    const recette = resultats[Number(carte.dataset.index)];
    carte.addEventListener('click', () => afficherFiche(recette));
    carte.addEventListener('keydown', (e) => { if (e.key === 'Enter') afficherFiche(recette); });
  }
}


// ---------- Écran 2 : création / calcul ----------

function nouvelleRecette() {
  brouillon = [];
  document.getElementById('nom').value = '';
  document.getElementById('portions').value = '';
  document.getElementById('erreur-nom').hidden = true;
  mettreAJourCreation();
  afficherEcran('ecran-creation');
}

function mettreAJourCreation() {
  const portions = Number(document.getElementById('portions').value);
  const portionsValides = Number.isInteger(portions) && portions >= 1;
  const champPortions = document.getElementById('portions');

  // Liste des ingrédients ajoutés
  const liste = document.getElementById('liste-ingredients');
  liste.innerHTML = '';
  brouillon.forEach((ingredient, index) => {
    const li = document.createElement('li');
    li.className = 'ligne';
    li.innerHTML = `
      <span>${proteger(ingredient.nom)}</span>
      <span class="detail">${formater(ingredient.quantiteG)} g · <b>${formater(kcalIngredient(ingredient))}</b> kcal
        <button class="supprimer" type="button" aria-label="Supprimer ${proteger(ingredient.nom)}">×</button></span>`;
    li.querySelector('.supprimer').addEventListener('click', () => {
      brouillon.splice(index, 1);
      mettreAJourCreation();
    });
    liste.appendChild(li);
  });

  // Totaux recalculés à chaque changement
  const total = totalPlat(brouillon);
  document.getElementById('total-plat').textContent = formater(total) + ' kcal';
  document.getElementById('total-portion').textContent =
    portionsValides ? formater(total / portions) + ' kcal' : '—';

  // Cas limites du user flow
  const portionsVides = champPortions.value === '';
  const erreurPortions = !portionsVides && !portionsValides;
  document.getElementById('erreur-portions').hidden = !erreurPortions;
  champPortions.classList.toggle('invalide', erreurPortions);

  document.getElementById('erreur-ingredients').hidden = brouillon.length > 0;
  document.getElementById('btn-enregistrer').disabled = brouillon.length === 0;
}

function enregistrer() {
  const nom = document.getElementById('nom').value.trim();
  const portions = Number(document.getElementById('portions').value);

  document.getElementById('erreur-nom').hidden = nom !== '';
  document.getElementById('nom').classList.toggle('invalide', nom === '');
  const portionsValides = Number.isInteger(portions) && portions >= 1;
  document.getElementById('erreur-portions').hidden = portionsValides;
  document.getElementById('portions').classList.toggle('invalide', !portionsValides);

  if (nom === '' || !portionsValides || brouillon.length === 0) return;

  const total = totalPlat(brouillon);
  const recette = {
    id: Math.max(0, ...recettes.map((r) => r.id)) + 1,
    titre: nom,
    portions: portions,
    ingredients: brouillon,
    totalKcal: Math.round(total),
    kcalParPortion: Math.round(total / portions),
    mienne: true
  };

  recettes.unshift(recette); // la nouvelle recette apparaît en tête de liste
  sauverMesRecettes();
  afficherListe();
  afficherFiche(recette);
}


// ---------- Écran 2b : sélecteur d'ingrédients ----------

function ouvrirSelecteur() {
  document.getElementById('recherche-ingredient').value = '';
  document.getElementById('etape-choix').hidden = false;
  document.getElementById('etape-quantite').hidden = true;
  afficherChoix();
  afficherEcran('ecran-ingredient');
  document.getElementById('recherche-ingredient').focus();
}

function afficherChoix() {
  const recherche = simplifier(document.getElementById('recherche-ingredient').value.trim());
  const liste = document.getElementById('liste-choix');
  const trouves = ingredientsDispo.filter((i) => simplifier(i.nom).includes(recherche));

  liste.innerHTML = '';
  for (const ingredient of trouves) {
    const li = document.createElement('li');
    li.className = 'ligne cliquable';
    li.tabIndex = 0;
    li.innerHTML = `<span>${proteger(ingredient.nom)}</span>
      <span class="detail">${formater(ingredient.kcalPour100g)} kcal / 100 g</span>`;
    li.addEventListener('click', () => choisirIngredient(ingredient));
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter') choisirIngredient(ingredient); });
    liste.appendChild(li);
  }
  document.getElementById('message-choix').hidden = trouves.length > 0;
}

function choisirIngredient(ingredient) {
  ingredientChoisi = ingredient;
  document.getElementById('ingredient-choisi').textContent = ingredient.nom;
  document.getElementById('ingredient-kcal').textContent = '· ' + ingredient.kcalPour100g + ' kcal / 100 g';
  document.getElementById('quantite').value = '';
  document.getElementById('erreur-quantite').hidden = true;
  document.getElementById('apercu-kcal').textContent = '';
  document.getElementById('etape-choix').hidden = true;
  document.getElementById('etape-quantite').hidden = false;
  document.getElementById('quantite').focus();
}

function apercuQuantite() {
  const quantite = Number(document.getElementById('quantite').value);
  document.getElementById('erreur-quantite').hidden = true;
  document.getElementById('apercu-kcal').textContent = quantite > 0
    ? '= ' + formater(kcalIngredient({ quantiteG: quantite, kcalPour100g: ingredientChoisi.kcalPour100g })) + ' kcal'
    : '';
}

function validerQuantite() {
  const quantite = Number(document.getElementById('quantite').value);
  if (!(quantite > 0)) {
    document.getElementById('erreur-quantite').hidden = false;
    return;
  }
  brouillon.push({
    nom: ingredientChoisi.nom,
    quantiteG: quantite,
    kcalPour100g: ingredientChoisi.kcalPour100g
  });
  mettreAJourCreation();
  afficherEcran('ecran-creation');
}

function retourSelecteur() {
  // à l'étape « quantité », la flèche revient au choix de l'ingrédient
  if (!document.getElementById('etape-quantite').hidden) {
    document.getElementById('etape-quantite').hidden = true;
    document.getElementById('etape-choix').hidden = false;
  } else {
    afficherEcran('ecran-creation');
  }
}


// ---------- Écran 3 : fiche recette ----------

function afficherFiche(recette) {
  recetteAffichee = recette;
  document.getElementById('fiche-titre').textContent = recette.titre;
  document.getElementById('fiche-portion').textContent = formater(recette.kcalParPortion);
  document.getElementById('fiche-total').textContent =
    'Total du plat : ' + formater(recette.totalKcal) + ' kcal · ' + portionsTexte(recette.portions);
  document.getElementById('fiche-description').textContent = recette.description || '';

  const infos = [];
  if (recette.commune) infos.push(recette.commune);
  if (recette.prixMoyen !== undefined) infos.push(recette.prixMoyen.toFixed(2) + ' CHF / portion');
  if (recette.estVegetarien) infos.push('Végétarien');
  document.getElementById('fiche-infos').textContent = infos.join(' · ');

  const liste = document.getElementById('fiche-ingredients');
  liste.innerHTML = '';
  for (const ingredient of recette.ingredients) {
    const li = document.createElement('li');
    li.className = 'ligne';
    li.innerHTML = `<span>${proteger(ingredient.nom)}</span><span class="detail">${formater(ingredient.quantiteG)} g</span>`;
    liste.appendChild(li);
  }

  document.getElementById('btn-supprimer').hidden = !recette.mienne;
  afficherEcran('ecran-fiche');
}

function supprimerRecette() {
  if (!confirm('Supprimer cette recette ?')) return;
  recettes = recettes.filter((r) => r !== recetteAffichee);
  sauverMesRecettes();
  afficherListe();
  afficherEcran('ecran-liste');
}


// ---------- Écran 4 : partage ----------

function texteFiche(recette) {
  let texte = recette.titre + ' — Ponson Cuisson\n';
  texte += formater(recette.kcalParPortion) + ' kcal par portion\n';
  texte += 'Total : ' + formater(recette.totalKcal) + ' kcal · ' + portionsTexte(recette.portions) + '\n\n';
  texte += 'Ingrédients :\n';
  for (const ingredient of recette.ingredients) {
    texte += '- ' + ingredient.nom + ' : ' + formater(ingredient.quantiteG) + ' g\n';
  }
  return texte;
}

function afficherPartage() {
  const r = recetteAffichee;
  document.getElementById('apercu-titre').textContent = r.titre;
  document.getElementById('apercu-portion').textContent = formater(r.kcalParPortion) + ' kcal';
  document.getElementById('apercu-total').textContent =
    'Total : ' + formater(r.totalKcal) + ' kcal · ' + portionsTexte(r.portions);
  document.getElementById('lien-email').href = 'mailto:?subject=' + encodeURIComponent(r.titre) +
    '&body=' + encodeURIComponent(texteFiche(r));
  document.getElementById('confirmation').hidden = true;
  afficherEcran('ecran-partage');
}

function confirmer(message) {
  const zone = document.getElementById('confirmation');
  zone.textContent = '✓ ' + message;
  zone.hidden = false;
}

async function copierTexte() {
  try {
    await navigator.clipboard.writeText(texteFiche(recetteAffichee));
    confirmer('Texte copié');
  } catch (erreur) {
    confirmer('Copie impossible sur cet appareil');
  }
}

async function partagerMessagerie() {
  if (navigator.share) {
    try {
      await navigator.share({ title: recetteAffichee.titre, text: texteFiche(recetteAffichee) });
      confirmer('Fiche partagée');
    } catch (erreur) {
      // l'utilisateur a fermé le menu de partage
    }
  } else {
    // sur ordinateur, pas de menu de partage : on copie le texte
    await copierTexte();
  }
}


// ---------- Formulaire de contact (fiche e3-4) ----------

// submit + preventDefault() : on valide la saisie sans recharger la page
function envoyerContact(event) {
  event.preventDefault();

  const champNom = document.getElementById('champ-nom');
  const champMessage = document.getElementById('champ-message');
  const nom = champNom.value.trim();
  const message = champMessage.value.trim();

  document.getElementById('erreur-champ-nom').hidden = nom.length > 0;
  document.getElementById('erreur-champ-message').hidden = message.length > 0;
  champNom.classList.toggle('invalide', nom.length === 0);
  champMessage.classList.toggle('invalide', message.length === 0);

  if (nom.length === 0 || message.length === 0) {
    document.getElementById('confirmation-contact').hidden = true;
    return;
  }

  document.getElementById('confirmation-contact').hidden = false;
  event.target.reset();
}


// ---------- Branchement des boutons ----------

// Anti-rebond (fiche S12-AV1) : le filtre attend 300 ms après la dernière frappe
const ATTENTE_RECHERCHE_MS = 300;
document.getElementById('recherche').addEventListener('input', debounce(afficherListe, ATTENTE_RECHERCHE_MS));
document.getElementById('filtre-vegetarien').addEventListener('change', afficherListe);
document.getElementById('btn-nouvelle').addEventListener('click', nouvelleRecette);
document.getElementById('form-contact').addEventListener('submit', envoyerContact);

document.getElementById('btn-annuler').addEventListener('click', () => afficherEcran('ecran-liste'));
document.getElementById('portions').addEventListener('input', mettreAJourCreation);
document.getElementById('btn-ajouter').addEventListener('click', ouvrirSelecteur);
document.getElementById('btn-enregistrer').addEventListener('click', enregistrer);

document.getElementById('btn-retour-ingredient').addEventListener('click', retourSelecteur);
document.getElementById('recherche-ingredient').addEventListener('input', debounce(afficherChoix, ATTENTE_RECHERCHE_MS));
document.getElementById('quantite').addEventListener('input', apercuQuantite);
document.getElementById('quantite').addEventListener('keydown', (e) => { if (e.key === 'Enter') validerQuantite(); });
document.getElementById('btn-valider').addEventListener('click', validerQuantite);

document.getElementById('btn-partager').addEventListener('click', afficherPartage);
document.getElementById('btn-supprimer').addEventListener('click', supprimerRecette);
document.getElementById('btn-retour-fiche').addEventListener('click', () => afficherEcran('ecran-fiche'));
document.getElementById('btn-messagerie').addEventListener('click', partagerMessagerie);
document.getElementById('btn-copier').addEventListener('click', copierTexte);
document.getElementById('lien-email').addEventListener('click', () => confirmer('Fiche partagée'));

for (const bouton of document.querySelectorAll('.btn-liste')) {
  bouton.addEventListener('click', () => afficherEcran('ecran-liste'));
}


// ---------- Démarrage ----------

// Lancement automatique au chargement du script
chargerRecettes();
