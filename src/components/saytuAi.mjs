export function answer(question, stats) {
  const q = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (/redig|ecri|prepar|brouillon|message/.test(q)) {
    const payment = /paiement|facture|reglement/.test(q)
    return { topic: payment ? 'paiement' : 'devis', draft: payment
      ? 'Bonjour,\n\nPourriez-vous nous confirmer la date prévue pour le règlement de la facture [référence] ? Si le paiement a déjà été effectué, merci de ne pas tenir compte de ce message.\n\nCordialement,'
      : 'Bonjour,\n\nAvez-vous pu consulter notre devis [référence] ? Je reste disponible pour répondre à vos questions ou ajuster notre proposition.\n\nBien cordialement,' }
  }
  const lines = []
  if (/priorit|resume|bilan|tache|action/.test(q)) lines.push('Tâches ouvertes · ' + stats.open)
  if (lines.length || /retard|relanc/.test(q)) lines.push('En retard · ' + stats.late)
  if (/bloqu|priorit|resume|bilan/.test(q)) lines.push('Tâches bloquées · ' + stats.blocked)
  if (/prospect/.test(q)) lines.push('Prospects suivis · ' + stats.prospects)
  if (/devis|resume|bilan/.test(q) && stats.quotes != null) lines.push('Devis au statut envoyé · ' + stats.quotes)
  return { text: lines.length ? 'Situation actuelle\n' + lines.join('\n') : 'Je peux afficher les priorités commerciales, compter les prospects ou préparer un message de relance. Essayez un raccourci ci-dessous.' }
}
