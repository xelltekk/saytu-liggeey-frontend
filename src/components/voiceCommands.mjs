const pages = [
  ['dashboard', 'tableau de bord|accueil', '/', 'le tableau de bord'],
  ['factures', 'factures?|facturation', '/factures', 'les factures'],
  ['devis', 'devis', '/devis', 'les devis'],
  ['clients', 'clients?|tiers', '/clients', 'les clients'],
  ['produits', 'produits?|catalogue', '/produits', 'le catalogue'],
  ['stock', 'stocks?|inventaire', '/stock', 'le stock'],
  ['prospection', 'prospection', '/prospection', 'la prospection'],
  ['prospection', 'suivi commercial', '/prospection/suivi', 'le suivi commercial'],
  ['agenda', 'agenda|calendrier', '/agenda', 'l’agenda'],
  ['paiements', 'paiements?|reglements?', '/paiements', 'les paiements'],
]
const forms = [
  ['factures', 'facture', 'une facture'],
  ['produits', 'produit|article', 'un produit'],
  ['paiements', 'paiement|reglement', 'un paiement'],
  ['agenda', 'rendez vous|evenement', 'un événement'],
]
export function normalizeVoice(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
}
export function voiceCommand(text, access) {
  const q = normalizeVoice(text).replace(/^(?:saytu |s il te plait )/,'').replace(/ s il te plait$/,'')
  const target = q.match(/^(?:ouvre|ouvrir|affiche|afficher|va sur|va dans|montre moi) (?:(?:la liste des|la page des|mon|mes|le|la|les|l|des) )?(.+)$/)
  const page = target && pages.find(([,pattern]) => new RegExp('^('+pattern+')$').test(target[1]))
  const create = q.match(/^(?:cree|creer|prepare|preparer|ajoute|ajouter|planifie|enregistre|nouveau|nouvelle) (?:(?:un|une|le|la) )?(?:(?:nouveau|nouvelle) )?(.+)$/)
  const form = create && forms.find(([,pattern]) => new RegExp('^('+pattern+')$').test(create[1]))
  if (!page && !form) return null
  const key = form ? 'new-'+form[0] : page[0]
  if (!access.includes(key)) return { text:'Cette commande nécessite des droits supplémentaires.' }
  const to = form ? '/'+form[0]+'/nouveau' : page[2]
  const label = form ? 'Préparer '+form[2] : 'Ouvrir '+page[3]
  return { text:form ? 'Ouvrez le formulaire pour compléter les informations. Rien n’a été enregistré.' : 'Confirmez pour ouvrir '+page[3]+'.', actions:[{label,to,voiceConfirm:true}] }
}

// Conversion des blocs Web Audio vers le format PCM mono 16 kHz attendu par le VPS.
export function pcmBlock(samples) {
  const data = new DataView(new ArrayBuffer(3200))
  for (let i=0;i<1600;i++) {
    const start=Math.floor(i*samples.length/1600), end=Math.floor((i+1)*samples.length/1600)
    let sum=0
    for (let j=start;j<end;j++) sum+=samples[j]
    data.setInt16(i*2, Math.round(Math.max(-1, Math.min(1, sum/Math.max(1,end-start)))*32767), true)
  }
  return new Uint8Array(data.buffer)
}
