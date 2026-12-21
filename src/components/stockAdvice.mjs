const number = value => Number(value).toLocaleString('fr-FR', { maximumFractionDigits: 3 })

export function depletion(item) {
  const free = item.restant ?? item.stock_disponible ?? item.stock_total
  if (free != null && Number(free) <= 0) return 'Stock épuisé ou réservé'
  const days = item.jours ?? item.couverture_jours
  if (days == null || !Number.isFinite(Number(days))) return 'Délai inconnu · aucune sortie récente'
  if (Number(days) < 1) return 'Rupture estimée dans moins d’un jour'
  return 'Rupture estimée dans ' + number(days) + (Number(days) === 1 ? ' jour' : ' jours')
}

export function stockAdvice(item) {
  const qty = item.quantite_recommandee
  const unit = item.unite || ''
  const suffix = Number(qty)>1 && unit==='pièce' ? 'pièces' : unit
  const order = qty == null ? '' : Number(qty)>0
    ? ('À commander · '+number(qty)+' '+suffix).trim()
    : 'Aucun complément calculé · vérifier les seuils'
  return [order,depletion(item)].filter(Boolean).join(' · ')
}
