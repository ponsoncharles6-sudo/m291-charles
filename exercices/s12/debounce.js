// =====================================================
// S12-AV1 — Anti-rebond (debounce) sur le champ de recherche
// Module ICT 291 · Parcours avancé
//
// Problème : l'événement "input" lance le filtre à CHAQUE touche.
// 10 lettres tapées en 2 secondes = 10 filtrages + 10 re-rendus du DOM.
//
// Solution : debounce(action, attenteMs) renvoie une nouvelle fonction
// qui attend `attenteMs` millisecondes de calme avant d'appeler `action`.
// Chaque nouvelle frappe annule le minuteur précédent (clearTimeout)
// et en relance un neuf (setTimeout) : seule la DERNIÈRE frappe compte.
//
// Utilisé dans js/app.js sur #recherche et #recherche-ingredient (300 ms).
// Ce fichier est chargé dans index.html AVANT js/app.js.
// =====================================================

function debounce(action, attenteMs) {
  let minuteur = null; // identifiant du setTimeout en cours

  return function (...args) {
    clearTimeout(minuteur); // on annule l'appel prévu par la frappe précédente
    minuteur = setTimeout(() => {
      action.apply(this, args); // 300 ms sans frappe : on exécute enfin
    }, attenteMs);
  };
}

// Petit test à coller dans la console du navigateur :
//
//   const direBonjour = debounce(() => console.log('Bonjour !'), 300);
//   direBonjour(); direBonjour(); direBonjour();
//   // → un seul « Bonjour ! » s'affiche, 300 ms après le dernier appel
