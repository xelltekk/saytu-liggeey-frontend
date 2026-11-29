import { moduleContributionIsAvailable } from './moduleContributions.mjs'

// L'agenda migré possède sa lecture ; la compatibilité reste réservée aux installations antérieures.
export function agendaReadRequest(context, month) {
  const ready = context?.configured !== false && context?.modules?.some(module => module.key === 'agenda' && module.activation_ready === true)
  return ready ? { url: '/agenda/calendrier', params: { month } } : { url: '/pilotage/aujourdhui', params: { month } }
}

// Les événements conservent leur propriétaire même lorsqu'ils sont regroupés dans un calendrier transversal.
export const agendaEventOwners = Object.freeze({
  rendez_vous: ['agenda'], depense_recurrente: ['agenda'], facture: ['factures'], devis: ['devis'],
  achat: ['achats'], fournisseur: ['fournisseurs_reglements'], leasing: ['leasing'],
  intervention: ['leasing', 'interventions_leasing'], caisse: ['caisse'],
})

// Le contrôle s'applique aux événements déjà chargés et aux légendes, sans effacer leurs données sources.
export function agendaEventIsAvailable(context, event = {}, user, targetPath) {
  const keys = agendaEventOwners[event.type || event.source || event.key]
  return moduleContributionIsAvailable(context, { ...(keys ? { modules: keys } : {}),
    ...(targetPath || typeof event.route === 'string' ? { path: targetPath || event.route } : {}) }, user)
}
