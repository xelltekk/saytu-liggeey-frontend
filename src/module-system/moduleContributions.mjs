import { moduleAvailabilitySignature, moduleIsAvailable, moduleKeysForPath } from './modulePolicy.mjs'

// Une contribution conserve ses métadonnées locales ; les manifestes décident seulement de sa disponibilité.
export function moduleContributionIsAvailable(context, contribution = {}, user) {
  if (contribution.path && (!String(contribution.path).startsWith('/') || String(contribution.path).startsWith('//'))) return false
  const keys = [...new Set([...(contribution.modules || (contribution.moduleKey ? [contribution.moduleKey] : [])), ...(contribution.path ? moduleKeysForPath(contribution.path) : [])])]
  const canUse = key => {
    if (!moduleIsAvailable(context, key)) return false
    const module = context?.modules?.find(item => item.key === key || item.aliases?.includes(key))
    // Les droits historiques restent inchangés tant que leur domaine n'a pas été migré.
    if (!user || !module?.activation_ready || module.core || context?.configured === false) return true
    if ((user.base_role || user.role) === 'admin' || user.role === 'admin') return true
    const permission = contribution.permission || `${module.key}.view`
    if (!permission.startsWith(`${module.key}.`)) return false
    return Array.isArray(user.permissions?.flat) && user.permissions.flat.includes(permission)
  }
  return keys.every(canUse) && (!contribution.anyModules?.length || contribution.anyModules.some(canUse))
}

// Les raccourcis, widgets et listes utilisent le même contrôle réactif sans modifier leurs données sources.
export function filterModuleContributions(context, contributions = [], user) {
  return contributions.filter(item => moduleContributionIsAvailable(context, item, user))
}

// Les catégories historiques de notifications possèdent un propriétaire local connu.
export const notificationOwners = Object.freeze({
  factures_retard: 'factures', devis_attente: 'devis', stock_alerte: 'stock',
  demandes_validation: 'depenses', rh_alertes: 'rh', achats: 'achats', portail_clients: 'portail_clients',
})

// Une notification composite vérifie aussi sa destination ; l'état chargé avant OFF ne reste jamais visible.
export function notificationIsAvailable(context, item = {}, group, user) {
  const key = notificationOwners[group] || (context?.modules?.some(module => module.key === item.module) ? item.module : null)
  return moduleContributionIsAvailable(context, { ...(key ? { moduleKey: key } : {}), ...(item.route ? { path: item.route } : {}) }, user)
    && (!item.route || moduleContributionIsAvailable(context, { path: item.route }, user))
}

// Les cibles d'import sont distinctes de l'inventaire complet et immuable du fichier SQL source.
export const importTargetContributions = Object.freeze({
  tiers: { moduleKey: 'clients', permission: 'clients.create' },
  products: { moduleKey: 'produits', permission: 'produits.create' },
  contacts: { moduleKey: 'contacts', permission: 'contacts.create' },
  stock: { moduleKey: 'stock', permission: 'stock.create' },
  quotes: { moduleKey: 'devis', permission: 'devis.create' },
  invoices: { moduleKey: 'factures', permission: 'factures.create' },
  'supplier-invoices': { moduleKey: 'fournisseurs_reglements', permission: 'fournisseurs_reglements.create' },
})

// Indique si un transfert peut encore contribuer, sans lancer ni annuler une écriture distante déjà commencée.
export function importTargetIsAvailable(context, target, user) {
  return !!importTargetContributions[target] && moduleContributionIsAvailable(context, importTargetContributions[target], user)
}

// Les comptes utilisateurs relèvent du noyau ; les autres sources de relations gardent leur propriétaire canonique.
export function relationSourceIsAvailable(context, source, user) {
  return moduleContributionIsAvailable(context, { moduleKey: source === 'users' ? 'core' : source }, user)
}

// Les champs de relation inaccessibles cessent de contribuer sans effacer les valeurs du brouillon.
export function availableRelationFields(fields = [], context, user) {
  return fields.filter(([, , type, source]) => type !== 'relation' || relationSourceIsAvailable(context, source, user))
}

// Compare seulement les champs envoyables ; une relation dormante ne bloque pas les autres modifications.
export function relationAwareSnapshot(value, fields = [], context, user) {
  if (!value || typeof value !== 'object') return JSON.stringify(value)
  const hidden = new Set(fields.filter(([, , type, source]) => type === 'relation' && !relationSourceIsAvailable(context, source, user)).map(([field]) => field))
  return JSON.stringify(Object.fromEntries(Object.entries(value).filter(([field]) => !hidden.has(field))))
}

// Les liens déjà chargés sont revérifiés à chaque bascule, indépendamment de leurs anciennes étiquettes.
export function availableRelationLinks(links = {}, fields = [], context, user) {
  const sources = Object.fromEntries(fields.filter(([, , type]) => type === 'relation').map(([field, , , source]) => [field, source]))
  return Object.fromEntries(Object.entries(links).filter(([field, path]) => (!sources[field] || relationSourceIsAvailable(context, sources[field], user)) && moduleContributionIsAvailable(context, { path }, user)))
}

// Un changement de droits projetés invalide aussi les contributions, même si la révision des modules reste identique.
export function contributionContextSignature(context, user) {
  const keys = (context?.modules || []).filter(module => module.activation_ready && !module.core).map(module => `${module.key}.`)
  const permissions = (user?.permissions?.flat || []).filter(permission => keys.some(prefix => permission.startsWith(prefix))).sort()
  return JSON.stringify([moduleAvailabilitySignature(context), permissions])
}

// Les catégories composites du centre n'imposent pas la présence de toutes leurs sources.
export function notificationGroupIsAvailable(context, group, user) {
  const owner = notificationOwners[group]
  if (owner) return moduleContributionIsAvailable(context, { moduleKey: owner }, user)
  if (group === 'ventes') return moduleContributionIsAvailable(context, { anyModules: ['factures', 'devis'] }, user)
  if (group === 'validation') return moduleContributionIsAvailable(context, { moduleKey: 'depenses' }, user)
  return moduleContributionIsAvailable(context, { ...(context?.modules?.some(module => module.key === group) ? { moduleKey: group } : {}) }, user)
}

// Les exports réutilisent les propriétaires locaux ; l'API conserve le dernier mot pour les droits et le contenu.
export function downloadContributionForEndpoint(url, action = 'view') {
  const path = String(url || '').split(/[?#]/)[0]
  const exportTarget = path.match(/^\/exports\/([a-z_-]+)(?:\/|$)/)?.[1]
  const exportOwners = {
    'balance-comptable': 'comptabilite', ecritures: 'comptabilite',
    'caisse-sessions': 'caisse', 'caisse-mouvements': 'caisse',
    'fournisseurs-reglements': 'fournisseurs_reglements', 'fournisseurs-factures': 'fournisseurs_reglements',
    stocks: 'stock', 'stocks-mouvements': 'stock',
    'prospection-objectifs': 'prospection', 'prospection-prospects': 'prospection', 'prospection-actions': 'prospection',
  }
  const keys = exportTarget ? [exportOwners[exportTarget] || exportTarget] : moduleKeysForPath(path)
  return { path: path.startsWith('/exports/') ? undefined : path, modules: keys,
    ...(keys.length === 1 && keys[0] !== 'core' ? { permission: `${keys[0]}.${action}` } : {}) }
}
