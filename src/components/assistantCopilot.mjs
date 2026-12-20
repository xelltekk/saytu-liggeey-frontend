import { watchAnswer } from './assistantWatch.mjs'
import { forecastAnswer } from './assistantForecast.mjs'
import { businessAnswer, intent, suggestions } from './assistantQuestions.mjs'

const clean = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[?!.]+$/,'').trim()
const money = value => Math.round(value).toLocaleString('fr-FR') + ' FCFA'
const denied = { text:'Ces données ne sont pas disponibles pour votre profil.' }
const periodHint = { text:'Période indisponible pour cette analyse. Précisez le mois en cours ou consultez les filtres de la rubrique.' }
const finance = access => access.includes('factures') && !access.includes('salesOnly')
const company = access => finance(access) && access.includes('dashboard')
const ranking = access => company(access) && access.includes('clients')
const isBrief = q => /^(quelles sont |donne.moi |affiche )?(mon |mes |le |un )?(briefing|priorites|programme du jour|point du jour)|que dois.je faire aujourd.hui/.test(q)

export async function briefing(access, get) {
  const sources = [
    ['prospection','/prospection/assistant',access.includes('prospection')],
    ['factures','/factures/stats',finance(access),{source:'facturation'}],
    ['stock','/stocks/alerts',access.includes('stock'),{niveau:'rupture'}],
    ['devis','/devis/stats',access.includes('devis')],
  ].filter(([, ,ok])=>ok)
  const results = await Promise.allSettled(sources.map(async ([,url,,params])=>get(url,params)))
  const data = {}, missing = []
  results.forEach((r,i)=>{
    const key = sources[i][0]
    if (r.status === 'fulfilled' && r.value) data[key] = r.value
    else missing.push(key)
  })
  const items = []
  function add(count,label,question,amount) {
    if (count == null || !Number.isFinite(Number(count))) return
    items.push({title:label+' · '+count+(amount == null || !Number(count) ? '' : ' · '+money(amount)),question,urgent:Number(count)>0})
  }
  const {factures,prospection,stock,devis} = data
  add(factures?.en_retard,'Factures en retard','Factures en retard',factures?.montant_retard)
  add(prospection?.late,'Actions en retard','Mes actions en retard')
  add(stock?.resume?.rupture,'Ruptures de stock','Quels produits sont en rupture ?')
  add(prospection?.blocked,'Actions bloquées','Actions bloquées')
  add(devis?.a_relancer,'Devis à relancer','Devis à relancer',devis?.montant_a_relancer)
  add(stock?.resume?.total,'Alertes de stock','Quelles sont les alertes de stock ?')
  const active = items.filter(item=>item.urgent)
  const advice = {
    'Factures en retard':'Vérifiez les derniers règlements avant de relancer.',
    'Mes actions en retard':'Reprenez la plus ancienne action en retard.',
    'Quels produits sont en rupture ?':'Vérifiez les arrivages avant de commander.',
    'Actions bloquées':'Identifiez les actions qui attendent une décision.',
    'Devis à relancer':'Commencez par les devis proches de leur échéance.',
    'Quelles sont les alertes de stock ?':'Comparez les stocks disponibles et les sorties récentes.',
  }
  const text = active.length ? advice[active[0].question] : items.length ? 'Aucune alerte sur les indicateurs disponibles.' : 'Aucun indicateur disponible.'
  return {stats:prospection, items:active.length ? active : items, text,
    warning:missing.length ? 'Données indisponibles · '+missing.join(', ') : '',
    time:new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}
}

export function prompts(access, context) {
  const extra = []
  if (context?.kind==='forecast') extra.push('Et à 30 jours ?', 'Et à 60 jours ?', 'Et à 90 jours ?')
  if (context?.kind === 'sales' && company(access)) {
    if (context.channel!=='boutique') extra.push('Et en boutique ?')
    if (context.channel!=='facturation') extra.push('Et la facturation ?')
    if (context.channel && context.channel!=='global') extra.push('Et au global ?')
    extra.push(context.year || context.previous ? 'Et ce mois ?' : 'Et cette année ?', 'Et le mois dernier ?')
  }
  if (context?.kind === 'client') extra.push(context.clients.length>1 ? 'Combien me doit le premier ?' : 'Combien me doit-il ?', 'Et le deuxième ?')
  if (context?.kind === 'balance') extra.push('Ses factures en retard ?', 'Prépare-lui une relance')
  if (context?.kind === 'invoices') extra.push('Et celles en retard ?')
  if (context?.kind === 'stock') extra.push('Et les ruptures ?', 'Et les stocks critiques ?', 'Toutes les alertes ?')
  if (context?.kind === 'devis') extra.push('Et les devis acceptés ?')
  if (ranking(access)) extra.push('Mon meilleur client ?')
  if (company(access)) extra.push('Compare mon CA au mois dernier')
  return [...new Set([...extra,...suggestions(access),'Mon briefing'])]
}

async function compare(q,access,get,previousOnly) {
  if (!company(access)) return denied
  const {ca_mensuel:series} = await get('/dashboard')
  const labels = series?.labels || []
  const i = labels.length-1
  const key = /boutique|caisse|comptoir/.test(q) ? 'boutique' : /factur/.test(q) ? 'facturation' : 'data'
  const values = series?.[key]
  if (i<1 || values?.length !== labels.length || ![values[i],values[i-1]].every(Number.isFinite)) return {text:'Comparaison indisponible pour ce canal.'}
  const now = values[i], previous = values[i-1], delta = now-previous
  const change = previous>0 ? ' ('+(delta>0?'+':'')+(delta*100/previous).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %)' : ' · base de comparaison nulle ou négative'
  const channel = key==='data' ? 'global' : key
  if (previousOnly) return {text:'CA '+channel+' TTC · '+labels[i-1]+' · '+money(previous),
    context:{kind:'sales',channel,previous:true},actions:[{label:'Tableau de bord',to:'/'}]}
  return {text:'CA '+channel+' TTC\n'+labels[i]+' à ce jour · '+money(now)+'\n'+labels[i-1]+' complet · '+money(previous)+'\nÉcart · '+(delta>0?'+':'')+money(delta)+change,
    context:{kind:'sales',channel,comparison:true}, actions:[{label:'Tableau de bord',to:'/'}]}
}

async function topClients(q,access,get,position) {
  if (!ranking(access)) return denied
  if (/mois|boutique|caisse|hier|semaine|trimestre|dernier|20\d\d/.test(q)) return {text:'Le classement disponible porte sur la facturation hors boutique de l’année en cours.'}
  const {top_clients:top} = await get('/dashboard')
  const count = Number(q.match(/top\s*(\d+)/)?.[1] || q.match(/(\d+) meilleurs? clients?/)?.[1] || (/clients\b/.test(q)?5:1))
  const list = position ? top?.slice(position-1,position) : top?.slice(0,Math.min(10,count))
  if (!list?.length) return {text:'Aucun client à ce rang dans le classement annuel.'}
  const clients = list.map(c=>({id:c.id,name:c.nom}))
  return {text:'Classement annuel · Facturation TTC hors boutique'+(list.length>1 ? '\nPrécisez le rang pour consulter le solde.' : ''),
    rows:list.map((c,i)=>({title:(position || i+1)+'. '+c.nom,detail:money(c.ca_total)+' · '+c.nb_factures+' facture(s)',actions:[{label:'Fiche client',to:'/clients?open='+c.id}]})),
    context:{kind:'client',clients}}
}

async function balance(client,access,get,late=false) {
  if (!ranking(access) || !client?.id) return denied
  const list = await get('/factures',{source:'facturation',quick:late?'en_retard':'impayees',client_id:client.id,per_page:100})
  const docs = list.data
  if (!Array.isArray(docs) || docs.length !== Number(list.total) ||
      docs.some(d=>Number(d.client_id)!==Number(client.id) || d.type!=='standard' || !(Number(d.reste_a_payer)>0))) {
    return {text:'La liste est incomplète ou incohérente. Consultez la fiche client pour vérifier le solde.',actions:[{label:'Fiche client',to:'/clients?open='+client.id}]}
  }
  const total = docs.reduce((sum,d)=>sum+Number(d.reste_a_payer),0)
  return {text:client.name+' · '+docs.length+' facture(s) '+(late?'en retard':'impayée(s)')+' · Toutes périodes hors boutique\nReste à encaisser · '+money(total),
    rows:docs.slice(0,5).map(d=>({title:d.numero,detail:money(d.reste_a_payer),actions:[{label:'Ouvrir',to:'/factures/'+d.id},{label:'Brouillon',kind:'paiement',reference:d.numero}]})),
    context:{kind:'balance',clients:[client],late}}
}

// Une précision de canal conserve la comparaison. Une période explicite la remplace.
function salesFollowUp(q,context) {
  const short = q.replace(/^(?:et |aussi |idem |pareil |meme chose |la meme chose |fais pareil |qu.en est.il )+/,'')
  const channel = /\b(boutique|caisse|comptoir|facturation|global|total)\b/.exec(short)?.[1]
  const period = /\b(mois|annee|annuel|trimestre|semaine|hier|20\d\d)\b/.test(short)
  const compare = /compar|evolu|variation|ecart|progress|pourcentage|en %/.test(short)
  if (!channel && !period && !compare) return q
  // Ne pas convertir une nouvelle question métier en demande de CA.
  const rest = short.replace(/\b(pour|sur|en|au|aux|du|de|la|le|les|l|a|un|une|mon|notre|cote|niveau|boutique|caisse|comptoir|facturation|global|total|ca|chiffre|d|affaires|ce|cette|mois|annee|annuel|cours|dernier|derniere|precedent|precedente|actuel|actuelle|comparaison|compare|evolution|variation|ecart|progression|pourcentage|quel|quelle|est|avec|trimestre|semaine|hier|20\d\d)\b/g,'').replace(/[\s'’%,:-]/g,'')
  if (rest || (/^(mon |notre )?(ca\b|chiffre d.affaires)/.test(q))) return q
  const mode = compare || (!period && context.comparison) ? 'compare ' : ''
  const implied = !period && !compare ? (context.year ? ' annuel' : context.previous ? ' mois dernier' : '') : ''
  return mode+'ca '+short+' '+(channel ? '' : context.channel || '')+implied
}

export async function respond(question,access,get,context) {
  let q = clean(question)
  const signal = await watchAnswer(q,access,get)
  if (signal) return signal
  const kind = intent(q)
  if (/^comment (a )?evolue (mon |le |notre )?(ca\b|chiffre d.affaires)/.test(q)) q=q.slice(8)
  else if (kind==='unsupported' || kind==='general') return businessAnswer(question,access,get)
  const forecast = await forecastAnswer(q,access,get,context)
  if (forecast) return forecast
  if (isBrief(q)) {
    const b = await briefing(access,get)
    return {text:[b.text,...b.items.map(i=>i.title),b.warning].filter(Boolean).join('\n'),brief:b}
  }
  const rank = q.match(/\b(premier|deuxieme|second|troisieme|quatrieme|cinquieme|[1-9]e|10e)\b/)
  const position = rank && ({premier:1,deuxieme:2,second:2,troisieme:3,quatrieme:4,cinquieme:5}[rank[1]] || parseInt(rank[1]))
  const clientFollow = /doit.il|me doit|nous doit|son solde|ses (factures|impayes|dettes)|lui une relance|sa dette/.test(q) ||
    (context?.clients && /^(et )?(celles |les )?en retard$/.test(q))
  if (clientFollow) {
    const client = context?.clients?.[position ? position-1 : 0]
    if (!client || (!position && context.clients.length>1)) return {text:'Sélectionnez un client, par exemple « Mon meilleur client ? » puis « Combien me doit-il ? ».',context}
    if (/mois|annee|semaine|20\d\d/.test(q)) return {text:'Le solde client est disponible toutes périodes confondues.',context}
    const result = await balance(client,access,get,/retard|echue/.test(q) || (kind==='draft' && context.late))
    if (kind==='draft' && result.rows?.length===1) return {...result,topic:'paiement',draft:true,reference:result.rows[0].title}
    if (kind==='draft' && result.rows?.length>1) result.text+='\nChoisissez la facture à relancer avec le bouton Brouillon.'
    return result
  }
  if (/meilleurs? clients?|top\s*\d* clients?|classement.*clients?/.test(q) || (position && context?.clients)) return topClients(q,access,get,position)
  if (context?.kind==='sales') q=salesFollowUp(q,context)
  if (context?.kind==='stock' && /^(et )?(toutes |seulement |uniquement )?(les )?(alertes|critiques|ruptures|epuises)$/.test(q)) q='stock '+q
  if (context?.kind==='devis' && /^(et )?(ceux |les )?(acceptes|envoyes|en attente|brouillons|a relancer|a facturer)$/.test(q)) q='devis '+q
  if (context?.kind==='invoices' && /^(et )?(seulement |uniquement )?(celles |les )?(en retard|echues|impayees)$/.test(q)) q='factures '+q
  if (context?.kind==='tasks' && /^(et )?(celles |les )?(en retard|bloquees|aujourd.hui)$/.test(q)) q='actions '+q
  const comparison = /compar|evolu|progress|variation|ecart|augmente|baisse/.test(q)
  if (intent(q)==='sales' && /annee (derniere|precedente)|semaine|trimestre|hier|20\d\d/.test(q)) return {...periodHint,context}
  if (intent(q)==='sales' && (comparison || /mois (dernier|precedent)/.test(q))) {
    if (/annee|annuel/.test(q)) return {...periodHint,context}
    return compare(q,access,get,!comparison)
  }
  const result = await businessAnswer(q,access,get)
  if (result.review || !result.actions || /période nécessite/.test(result.text)) return result
  const topic = intent(q)
  if (topic==='sales') {
    const channel = /boutique|caisse|comptoir/.test(q)?'boutique':/factur/.test(q)?'facturation':/global|total/.test(q)?'global':''
    result.context={kind:topic,channel,year:/annee|annuel/.test(q)}
  } else if (['invoices','stock','devis','tasks'].includes(topic)) result.context={kind:topic}
  return result
}
