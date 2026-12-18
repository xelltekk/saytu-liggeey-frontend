const num = n => Number(n) || 0
const fmt = n => num(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 })
const amount = n => fmt(Math.round(num(n))) + ' FCFA'
const row = (scenario, label, detail, action = '', target = '') => ({ scenario, label, detail, action, target })

export function dashboardInsights(k, scope) {
  if (!k || !Object.keys(k).length) return []
  const items = []
  if (scope === 'business') {
    if (k.factures_en_retard > 0) items.push(row('retards', 'Échéances dépassées',
      'Factures en retard · ' + k.factures_en_retard + '. Vérifiez les derniers règlements avant de relancer.',
      'Voir les retards', '/factures?quick=en_retard'))
    if (k.encours_total > 0) items.push(row('encours', 'Encaissements',
      amount(k.encours_total) + ' restent à encaisser, toutes échéances confondues. Classez les soldes par date prévue.',
      'Voir les encours', '/factures?quick=encours'))
    if (k.ca_mois != null) items.push(row('revue', 'Activité du mois',
      'Chiffre d’affaires du mois · ' + amount(k.ca_mois) + '. Vérifiez les dernières factures avant de clôturer la période.'))
  }
  if (scope === 'commercial' && k.devis_en_cours != null) items.push(row('portefeuille', 'Portefeuille',
    'Devis en cours · ' + k.devis_en_cours + '. Vérifiez la prochaine étape de chaque offre.', 'Voir les devis', '/devis'))
  if (scope === 'stock' && k.stock_alertes != null) items.push(row('disponibilite', 'Disponibilité',
    'Alertes de stock · ' + k.stock_alertes + ' · Ruptures · ' + fmt(k.ruptures_stock) + '. Contrôlez les quantités réservées.',
    'Voir les alertes', '/stock?tab=alertes'))
  return items
}

export function quoteInsights(s) {
  const items = []
  if (s.a_relancer > 0) items.push(row('relances', 'Relances',
    'Devis à relancer · ' + s.a_relancer + ' pour ' + amount(s.montant_a_relancer) + ' TTC. Vérifiez la validité avant de reprendre contact.',
    'Filtrer les relances', 'a_relancer'))
  if (s.acceptes_a_facturer > 0) items.push(row('facturation', 'Facturation',
    'Devis acceptés à facturer · ' + s.acceptes_a_facturer + ' pour ' + amount(s.montant_total_acceptes) + ' TTC. Vérifiez la livraison et les acomptes.',
    'Voir les devis acceptés', 'acceptes_a_facturer'))
  if (s.brouillons > 0) items.push(row('brouillons', 'Brouillons',
    'Offres en préparation · ' + s.brouillons + '. Contrôlez les délais et les prix avant envoi.', 'Voir les brouillons', 'brouillon'))
  if (s.decides > 0) items.push(row('conversion', 'Conversion',
    'Sur ' + s.decides + ' décisions, ' + fmt(s.taux_acceptation) + ' % de devis acceptés ou facturés. Refus · ' + fmt(s.refuses) + '.',
    s.refuses > 0 ? 'Examiner les refus' : '', 'refuse'))
  return items
}

export function stockInsights(k) {
  if (!k.produits_geres && !k.alertes && !k.ruptures) return []
  const items = []
  if (k.ruptures > 0) items.push(row('ruptures', 'Ruptures',
    'Ruptures · ' + k.ruptures + '. Vérifiez le disponible dans les autres entrepôts et les arrivages avant tout achat.',
    'Voir les alertes', 'alertes'))
  if (k.alertes > 0) items.push(row('seuils', 'Seuils',
    'Alertes · ' + k.alertes + '. Comparez la couverture aux délais de livraison pour prioriser les commandes.',
    'Étudier les besoins', 'reappro'))
  if (!items.length) items.push(row('inventaire', 'Contrôle',
    'Produits suivis · ' + k.produits_geres + '. Préparez un contrôle des références à forte rotation.', 'Voir les emplacements', 'stock'))
  return items
}

export function coverageInsights(rows) {
  const candidates = rows.filter(r => num(r.quantite_recommandee) > 0)
  const days = r => r.couverture_jours == null ? Infinity : num(r.couverture_jours)
  candidates.sort((a,b) => Number(b.stock_disponible <= 0) - Number(a.stock_disponible <= 0) ||
    days(a) - days(b) || num(b.sorties_periode) - num(a.sorties_periode))
  const p = candidates[0]
  if (!p) return []
  const reason = p.stock_disponible <= 0 ? 'aucun disponible' : Number.isFinite(days(p)) ? fmt(days(p)) + ' j de couverture' : 'couverture non estimée'
  return [row('couverture', 'À vérifier en premier',
    (p.libelle || p.reference) + ' · ' + reason + '. Suggestion à valider · ' + fmt(p.quantite_recommandee) + ' ' + (p.unite || '') +
    ' · Budget estimé ' + amount(p.budget_estime) + '. Vérifiez les arrivages en cours.')]
}

export function salesInsights(summary) {
  const rows = summary.items || []
  const sum = key => rows.reduce((n,r) => n + num(r[key]), 0)
  const items = []
  const open = sum('a_faire') + sum('en_cours') + sum('bloquees')
  const late = sum('retard')
  if (sum('bloquees')) items.push(row('blocages', 'Blocages',
    'Tâches attribuées bloquées · ' + sum('bloquees') + '. Identifiez la décision attendue pour chacune.', 'Voir les blocages', 'bloquee'))
  if (late) items.push(row('retards', 'Retards',
    late + ' sur ' + open + ' tâches ouvertes attribuées sont en retard' + (open ? ' (' + Math.round(late / open * 100) + ' %)' : '') +
    '. Les tâches bloquées peuvent aussi être en retard.', 'Voir les retards', 'overdue'))
  if (summary.non_affectees > 0) items.push(row('affectation', 'Attribution',
    'Tâches ouvertes sans responsable · ' + summary.non_affectees + '. Vérifiez la charge avant de les répartir.', 'Voir sans responsable', 'unassigned'))
  if (rows.length) items.push(row('bilan', 'Bilan de période',
    'Sur la période choisie · ' + sum('terminees') + ' actions terminées selon leur date prévue. ' +
    (sum('ca') > 0 ? 'CA TTC facturé attribué · ' + amount(sum('ca')) + '. ' : '') +
    'Prospects suivis toutes périodes · ' + sum('prospects') + '.'))
  return items
}
