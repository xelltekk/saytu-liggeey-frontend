import { normalizeVoice } from './voiceCommands.mjs'

// A learned phrase can select an existing read, never an action or stored answer.
const choices = [
  ['CA global du mois','factures'],
  ['CA boutique du mois','dashboard'],
  ['CA facturation du mois','factures'],
  ['Factures impayées','invoices'],
  ['Factures en retard','invoices'],
  ['Ruptures de stock','stock'],
  ['Produits à commander','stock'],
  ['Valeur du stock','stock'],
  ['Devis à relancer','devis'],
]
export function targets(access) {
  return choices.filter(([label,scope])=>{
    if(scope==='invoices') return access.includes('factures') && !access.includes('salesOnly')
    if(scope==='dashboard' || label==='CA global du mois')
      return access.includes('dashboard') && access.includes('factures') && !access.includes('salesOnly')
    return access.includes(scope)
  }).map(([label])=>label)
}

function key(q) {
  if(typeof q!=='string' || q.length>160 || /[\d@:/]/.test(q)) return ''
  // Keep "ça" distinct from "CA" and preserve Wolof letters.
  return q.normalize('NFC').toLowerCase().replace(/[?!.,]+$/g,'').trim().replace(/\s+/g,' ')
}
export function corrections(map = new Map()){
  return {
    canLearn:q=>key(q).length>=2,
    remember(q,target,access){
      const k=key(q)
      if(k.length<2 || !targets(access).includes(target))return false
      map.delete(k)
      map.set(k,target)
      if(map.size>20)map.delete(map.keys().next().value)
      return true
    },
    recall(q,access){
      const target=map.get(key(q))
      return targets(access).includes(target) ? target : ''
    },
    forget(q){map.delete(key(q))},
    clear(){map.clear()},
  }
}

// Search only the current thread. Reconstruct a filter, never reuse figures or client records.
export function followUp(text,history){
  if(!text || /[@\d:/]/.test(text))return
  const q=normalizeVoice(text).replace(/^(?:et |alors |nak |maintenant |non |plutot )+/,'').replace(/ (nak|rek|plutot)$/,'')
  const recent=history.slice(-20).reverse().flatMap(item=>item.topics || (item.context?[item.context]:[]))
  if(['balance','client','tasks','forecast','devis'].includes(history.at(-1)?.context?.kind) && /^(?:celles |seulement celles |a |le mois|ce mois|cette annee)/.test(q))return
  const sale=recent.find(c=>c.kind==='sales')
  if(sale){
    if(q==="caisse" || q==="boutique" || q==="facturation")return
    const channel=/^(?:(?:en|pour|cote|a|au) )?(?:la |le )?(boutique|facturation|global|caisse|comptoir)$/.exec(q)?.[1]
    const period=/^(?:le )?(mois dernier|ce mois ci|ce mois|cette annee|weer wii|weer bi weesu|ren)$/.exec(q)?.[1]
    if(channel || period || /^(?:revenons (?:aux ventes|au ca)|reprends (?:les ventes|le ca))$/.test(q)){
      const when=period ? ({'weer wii':'ce mois','weer bi weesu':'mois dernier',ren:'cette annee'}[period]||period)
        : sale.year?'cette annee':sale.previous?'mois dernier':sale.comparison?'comparaison':'ce mois'
      const scope=channel || sale.channel || ''
      return ('CA '+scope+' '+when).replace(/\s+/g,' ')
    }
  }
  if(recent.some(c=>c.kind==='stock') && /^(?:seulement |uniquement )?(?:les )?(ruptures|stocks critiques|articles epuises)$/.test(q))
    return q.includes('critiques')?'stocks critiques':'ruptures de stock'
  if(recent.some(c=>c.kind==='invoices') && /^(?:seulement |uniquement )?celles (?:en retard|echues|impayees)$/.test(q))
    return q.includes('impayees')?'factures impayées':'factures en retard'
}
