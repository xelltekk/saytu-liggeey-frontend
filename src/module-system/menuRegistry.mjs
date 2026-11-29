import { FileText, Settings } from 'lucide-vue-next'
import { contactsUi } from '../modules/contacts/ui.js'
import { connaissancesUi } from '../modules/connaissances/ui.js'
import { moduleKeysForPath } from './modulePolicy.mjs'

// Le registre local limite les manifestes aux destinations réellement livrées avec cette version.
const localMenus = {
  '/': { moduleKey: 'dashboard', group: null },
  '/pilotage': { moduleKey: 'pilotage', group: 'pilotage' },
  '/agenda': { moduleKey: 'agenda', group: 'pilotage' },
  '/clients': { moduleKey: 'clients', group: 'ventes' },
  '/prospection': { moduleKey: 'prospection', group: 'ventes' },
  '/devis': { moduleKey: 'devis', group: 'ventes' },
  '/factures': { moduleKey: 'factures', group: 'ventes' },
  '/caisse': { moduleKey: 'caisse', group: 'boutique' },
  '/achats': { moduleKey: 'achats', group: 'achats' },
  '/produits': { moduleKey: 'produits', group: 'stock' },
  '/categories-produits': { moduleKey: 'produits', group: 'stock' },
  '/stock': { moduleKey: 'stock', group: 'stock' },
  '/entrepots': { moduleKey: 'stock', group: 'stock' },
  '/tresorerie-comptes': { moduleKey: 'tresorerie', group: 'analyse' },
  '/compta/plan': { moduleKey: 'comptabilite', group: 'analyse' },
  '/compta/grand-livre': { moduleKey: 'comptabilite', group: 'analyse' },
  '/compta/balance': { moduleKey: 'comptabilite', group: 'analyse' },
  '/compta/ecritures': { moduleKey: 'comptabilite', group: 'comptabilite' },
  '/paiements': { moduleKey: 'paiements', group: 'comptabilite' },
  '/recouvrement': { moduleKey: 'recouvrement', group: 'comptabilite' },
  '/fournisseurs-reglements': { moduleKey: 'fournisseurs_reglements', group: 'comptabilite' },
  '/depenses': { moduleKey: 'depenses', group: 'comptabilite' },
  '/rh': { moduleKey: 'rh', group: 'rh' },
  '/leasing': { moduleKey: 'leasing', group: 'administration' },
  '/importation': { moduleKey: 'importation', group: 'administration' },
  [contactsUi.menu.path]: contactsUi.menu,
  '/metier/commandes_clients': { moduleKey: 'commandes_clients', label: 'Commandes clients', group: 'ventes' },
  '/metier/contrats_services': { moduleKey: 'contrats_services', label: 'Contrats de services', group: 'services' },
  '/metier/projets': { moduleKey: 'projets', label: 'Projets et tâches', group: 'pilotage' },
  '/metier/sav': { moduleKey: 'sav', label: 'Tickets clients / SAV', group: 'services' },
  [connaissancesUi.menu.path]: connaissancesUi.menu,
  '/configuration/modules': { moduleKey: 'core', label: 'Modules', group: 'configuration', administration: true },
}

// Projette les manifestes avec les icônes locales et les restrictions déjà livrées ; aucune URL distante n'est acceptée.
export function projectDeclaredMenus(declarations, historicalMenus = []) {
  if (!Array.isArray(declarations)) return []
  const menus = []
  const seen = new Set()
  for (const declaration of declarations) {
    const known = localMenus[declaration?.path]
    if (!known || declaration.activation_ready !== true || declaration.module_key !== known.moduleKey || seen.has(declaration.path)) continue
    const historical = historicalMenus.find(item => item.to === declaration.path)
    // Une permission étrangère ne peut pas transformer une contribution en accès à une autre rubrique.
    const permission = known.administration ? 'modules.manage' : historical?.permission || `${known.moduleKey}.view`
    if (declaration.permission && declaration.permission !== permission) continue
    seen.add(declaration.path)
    menus.push({
      ...historical,
      to: declaration.path,
      label: typeof declaration.label === 'string' && declaration.label.trim() ? declaration.label.slice(0, 100) : historical?.label || known.label,
      icon: historical?.icon || (known.administration ? Settings : FileText),
      roles: known.administration ? ['admin'] : [],
      permission,
      businessKey: historical?.businessKey || (declaration.path.startsWith('/metier/') ? known.moduleKey : undefined),
      moduleKey: known.moduleKey,
      moduleAdministration: !!known.administration,
      moduleMenuGroup: known.group,
      manifestManaged: true,
    })
  }
  return menus
}

// Chaque domaine migré quitte automatiquement les menus historiques ; les autres gardent leur comportement antérieur.
export function manifestManagedModuleKeys(context) {
  if (context?.configured === false || !Array.isArray(context?.declared_menus)) return []
  const known = new Set(Object.values(localMenus).map(item => item.moduleKey))
  return (context.modules || []).filter(module => module.activation_ready === true && !module.core && known.has(module.key)).map(module => module.key)
}

// Remplace uniquement les contributions des domaines migrés, y compris lorsque leur manifeste n'émet aucun menu autorisé.
export function projectModuleMenus(historicalMenus, context) {
  const managed = new Set(manifestManagedModuleKeys(context))
  const historical = historicalMenus.filter(item => !moduleKeysForPath(item.to).some(key => managed.has(key)))
  const historicalPaths = new Set(historical.map(item => item.to))
  const declared = projectDeclaredMenus(context?.declared_menus, historicalMenus).filter(item => !historicalPaths.has(item.to))
  return [...historical, ...declared]
}
