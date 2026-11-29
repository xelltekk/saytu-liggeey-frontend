import { moduleContributionIsAvailable } from './moduleContributions.mjs'

// Les composants sont livrés localement ; chaque indicateur déclare les sources réellement interrogées par son API.
export const dashboardContributions = Object.freeze({
  annonces: { moduleKey: 'rh' },
  revenue: { moduleKey: 'factures' },
  receipts: { moduleKey: 'paiements' },
  clients: { moduleKey: 'clients' },
  quotes: { moduleKey: 'devis' },
  stock: { modules: ['stock', 'produits'] },
  tresorerie: { modules: ['tresorerie', 'comptabilite'] },
  ca: { moduleKey: 'factures' },
  top_clients: { modules: ['factures', 'clients'] },
  top_produits: { modules: ['factures', 'produits'] },
  factures: { modules: ['factures', 'clients'] },
  derniers_paiements: { modules: ['paiements', 'clients'] },
  devis_attente: { modules: ['devis', 'clients'] },
  commerciaux: { modules: ['prospection', 'clients'] },
})

// Les blocs composites restent visibles si au moins un de leurs panneaux peut encore contribuer.
export function dashboardContributionIsAvailable(context, key, user) {
  if (key === 'tops') return ['top_clients', 'top_produits'].some(part => dashboardContributionIsAvailable(context, part, user))
  if (key === 'suivis') return ['derniers_paiements', 'devis_attente'].some(part => dashboardContributionIsAvailable(context, part, user))
  return !!dashboardContributions[key] && moduleContributionIsAvailable(context, dashboardContributions[key], user)
}
