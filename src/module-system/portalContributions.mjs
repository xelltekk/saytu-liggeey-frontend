// Le portail invité utilise uniquement les capacités de son compte, sans dépendre des stores privés ERP.
export const portalSectionOwners = Object.freeze({ tickets: 'sav', prix: 'devis', commandes: 'commandes_clients', contrats: 'contrats_services', connaissances: 'connaissances' })

// Un champ absent conserve la compatibilité ; un false explicite interdit toute contribution de la rubrique.
export function portalSectionIsAvailable(account, section) {
  const owner = portalSectionOwners[section]
  return !!owner && account?.capabilities?.portail_clients !== false && account?.capabilities?.[owner] !== false
}

// Les notifications chargées avant OFF disparaissent immédiatement, sans supprimer leur état serveur.
export function projectPortalNotifications(account, payload = {}) {
  const items = (payload.items || []).filter(item => portalSectionIsAvailable(account, item.kind))
  const changed = Object.values(account?.capabilities || {}).some(value => value === false)
  return { ...payload, items, unread: changed ? items.filter(item => !item.read_at).length : Number(payload.unread) || 0 }
}
