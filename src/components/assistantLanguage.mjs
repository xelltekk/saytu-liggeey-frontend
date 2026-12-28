import { normalizeVoice } from './voiceCommands.mjs'
import { respond } from './assistantCopilot.mjs'

// Only translate complete read-only requests. Never rewrite a draft, name or reference.
function wolof(input) {
  const q=input.replace(/^(?:wax ma |wax nu |dis moi )/,'')
  const sale=/^(?:naata|nata|gnata|gnaata) (?:lanu|lagnu|la nu|la gnu|la nuy) (?:jaay|jay|diaye)(?: (?:ci |a la |en )?(?:boutique|butik(?: bi)?))?(?: (weer wii|wer wi|weer wi|ce mois ci|ce mois|weer bi weesu|ren|tey|tay))?$/.exec(q)
  if(sale) {
    const period=({ren:'cette annee',tey:'aujourd hui',tay:'aujourd hui','weer bi weesu':'mois dernier'})[sale[1]] || 'ce mois'
    return 'ventes '+(/boutique|butik/.test(q)?'boutique ':'')+period
  }
  if(/^(?:kan moo (?:feyul|fayul|feyagul|fayagul)|kan moo des a (?:fey|fay)|qui (?:nous|me) doit du (?:xalis|khalis|khaliss|haliss))$/.test(q))return 'factures impayees'
  if(/^(?:lan moo jeex|lan moo diekh|quels produits sont jeex|produits yi jeex)(?: (?:ci |en )?(?:stock bi|boutique|butik bi))?$/.test(q))return 'ruptures de stock'
  if(/^(?:lan (?:lanu|lagnu|la nu) war a (?:jend|diend)|on doit (?:jend|diend) quoi|qu est ce qu on doit jend)$/.test(q))return 'produits a commander'
  if(/^(?:naka|nanga) (?:les ventes|ventes yi|njaay mi|njaay bi)$/.test(q))return 'ventes ce mois'
  return input
}

function topic(input) {
  input=wolof(input)
  const q = input.replace(/^(?:(?:dis moi|donne moi|montre moi|affiche|quel est|quels sont|quelles sont|et aussi|aussi|cote|pour|le|la|les|mon|mes|nos|notre) )+/, '')
  if (/^compare (?:mon |le |notre )?(?:ca|chiffre d affaires|ventes)(?: (?:en )?(?:boutique|facturation))?(?: (?:de )?ce mois(?: ci)?)? (?:au|avec le) mois dernier$/.test(q)) {
    return {query:'compare CA '+(q.match(/boutique|facturation/)?.[0] || '')+' au mois dernier'}
  }
  const period = q.match(/ (ce mois ci|ce mois|du mois|mois dernier|le mois dernier|cette annee|de l annee|aujourd hui|hier|ce matin|cette semaine)$/)?.[1]
  const base = period ? q.slice(0,-period.length-1) : q
  if (/^(?:(?:ca|chiffre d affaires?|ventes|on a (?:fait|vendu|vendu pour) combien|combien (?:on a|a t on) (?:fait|vendu)|on est a combien|ca dit quoi cote ventes|c est comment cote ventes|naka (?:les )?ventes|les ventes c est comment|ca donne quoi les ventes)(?: (?:en |de la |cote |au |a la )?(?:global|boutique|facturation|caisse|comptoir))?|(?:boutique|caisse) a fait combien|combien a fait la boutique|compare (?:la )?boutique (?:avec |a )?(?:la )?facturation)$/.test(base)) {
    if (!period && /^(on est a combien|on a fait combien|combien on a fait)$/.test(base)) return
    if (/aujourd hui|hier|matin|semaine/.test(period || '')) return {hint:'Pour les ventes de cette période, utilisez les filtres du tableau de bord. Je peux comparer ce mois et le mois dernier.'}
    const channel = ['boutique','facturation','caisse','comptoir','global'].filter(x=>base.includes(x)).join(' ')
    return {query:('CA '+channel+' '+(period || '')).trim()}
  }
  if (/^(qui (?:n a|a) pas (?:encore )?(?:paye|regle)|qui (?:nous|me) doit (?:de l argent|des sous|du khaliss?|du xaalis)|combien (?:on (?:me|nous) doit|il reste a encaisser)|on (?:nous|me) doit combien|qui doit encore payer|(?:factures? )?impayees?|impayes|reste a encaisser|clients? qui (?:n ont|ont) pas (?:encore )?paye)$/.test(q)) return {query:'factures impayées'}
  if (/^(?:factures? (?:en retard|echues?)|qui est en retard de paiement)$/.test(q)) return {query:'factures en retard'}
  if (/^(?:qu est ce qui est fini|quels produits sont finis|quels produits sont en rupture|qu est ce qui (?:manque|est epuise)|produits? (?:finis en boutique|epuises|en rupture)|ruptures?(?: de stock)?|stock en rupture)(?: en boutique| en stock)?$/.test(q)) return {query:'ruptures de stock'}
  if (/^(?:il faut (?:racheter|acheter|commander) quoi|on (?:rachete|commande) quoi|quels produits commander|qu est ce qu (?:on doit|il faut) (?:acheter|commander)|(?:produits?|articles?) a commander|reapprovisionnement)$/.test(q)) return {query:'produits à commander'}
  if (/^(?:stock|alertes? (?:de )?stock)$/.test(q)) return {query:'alertes de stock'}
  if (/^(devis a relancer|valeur du stock|meilleurs clients)$/.test(q)) return {query:q}
}

export async function localAnswer(question, access, get) {
  if (question.length>500 || /[@\d/:]/.test(question)) return
  const q = normalizeVoice(question.toLowerCase().replace(/(?<![a-z])ça\b/g,'cela').replace(/[,;?&]+/g,' et '))
    .replace(/^(?:(?:bonjour|bonsoir|asalaam maalekum|salaam maalekum|salam malekoum|salaam aleekum|salam(?: al(?:ey|ay)koum)?|salaam|salut|saytu|stp|svp|s il te plait|s il vous plait|et|dis moi|wax ma|wax nu) )+/,'')
    .replace(/(?: (?:et|nak|rek|rekk|baax na|jerejef|jerejeff|stp|svp|merci|s il te plait|s il vous plait))+$/,'')
    .replace(/cela donne quoi les ventes/g,'ca donne quoi les ventes')
    .replace(/cela dit quoi cote ventes/g,'ca dit quoi cote ventes')
    .replace(/^(?:compare |(?:le |mon )?ca (?:de la )?)?(?:la )?boutique et (?:la )?facturation\b/,'compare boutique facturation')
  if (q==='stock') return
  const parts = q.split(/ (?:et |puis |ensuite |aussi )+/).map(topic)
  if (parts.some(p=>!p)) {
    if (parts.length>1 && parts.some(Boolean) && !/^(?:comment|pourquoi|explique|prepare|cree|ouvre|envoie)\b/.test(q)) {
      return {text:'Je ne comprends pas toutes les parties de la demande. Posez-les séparément pour préciser les filtres.'}
    }
    if (/\bcela\b/.test(q)) return {text:'Pouvez-vous préciser le sujet, par exemple les ventes, le stock ou les impayés ?'}
    return
  }
  if (parts.length>3) return {text:'Posez jusqu’à trois questions à la fois pour obtenir le détail de chaque réponse.'}
  // A previous-month comparison reads one series per channel.
  const queries = parts.flatMap(p=>p.query?.includes('boutique facturation') && p.query.includes('mois dernier')
    ? [{query:'CA boutique mois dernier'},{query:'CA facturation mois dernier'}] : [p])
  const answers = await Promise.all(queries.map(p=>p.hint ? {text:p.hint} : respond(p.query,access,get,null)))
  if (answers.length===1) return answers[0]
  return {
    text:answers.map((a,i)=> (i+1)+'. '+(queries[i].query || 'Ventes')+'\n'+a.text).join('\n\n'),
    rows:answers.flatMap((a,i)=>(a.rows || []).map(row=>({...row,title:(i+1)+'. '+row.title}))),
    actions:answers.flatMap(a=>a.actions || []),
    topics:answers.slice().reverse().map(a=>a.context).filter(c=>['sales','invoices','stock','devis'].includes(c?.kind)),
    context:answers.at(-1).context,
  }
}
