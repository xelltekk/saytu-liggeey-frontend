// Les prix du catalogue sont exprimés HT par unité de vente, au centime près.
function centimes(valeur) {
  if (typeof valeur !== 'number' && typeof valeur !== 'string') return null
  const texte = String(valeur).trim().replace(/(?<=\d)[ \u202f\u00a0](?=\d{3}(?:\D|$))/g, '').replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(texte)) return null
  const entier = Math.round(Number(texte) * 100)
  return Number.isSafeInteger(entier) ? entier : null
}

// Les deux ratios ont la même marge brute mais des dénominateurs différents.
function ratios(cout, vente) {
  const brut = vente - cout
  return {
    brut: cout ? brut / 100 : null,
    marge: cout ? Math.round(brut * 10000 / cout) / 100 : null,
    marque: cout && vente ? Math.round(brut * 10000 / vente) / 100 : null,
  }
}

// Une unité par référence affichée. Le ratio des sommes pondère chaque taux par son coût.
export function margesCatalogue(produits) {
  let cout = 0
  let vente = 0
  let exclus = 0
  let suspects = 0
  for (const produit of produits) {
    const achat = centimes(produit.prix_achat_ht)
    const prix = centimes(produit.prix_vente_ht)
    if (!achat || prix === null) {
      exclus++
      continue
    }
    if (prix >= 11 * achat) suspects++
    cout += achat
    vente += prix
  }
  return { ...ratios(cout, vente), exclus, suspects }
}

// Le tiret distingue un taux indisponible d'une marge effectivement nulle.
export function tauxHt(taux) {
  return taux == null ? '—' : taux.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %'
}
