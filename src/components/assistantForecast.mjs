const money = value => Math.round(value).toLocaleString('fr-FR')+' FCFA'
const horizons = [30,60,90]
const labels = {ventes:'Prévision du CA',tresorerie:'Prévision de trésorerie',anomalies:'Détecter les anomalies'}
const mean = values => values.reduce((sum,n)=>sum+n,0)/values.length
const median = values => [...values].sort((a,b)=>a-b)[1]
const date = iso => iso.split('-').reverse().join('/')
const allowed = (access,kind) => {
  if (!access.includes('dashboard') || access.includes('salesOnly')) return false
  const sales=access.includes('factures'), cash=access.includes('cashForecast')
  return kind==='ventes' ? sales : kind==='tresorerie' ? cash : sales || cash
}

export function forecastPrompts(access) {
  return Object.keys(labels).filter(kind=>allowed(access,kind)).map(kind=>labels[kind])
}

function usable(rows,key='montant') {
  return rows?.length===3 && rows.every(r=>r.nombre>0 && Number.isFinite(r[key]))
}

function project(data,kind,days) {
  const cash=kind==='tresorerie'
  const balance=data.tresorerie?.solde
  const history=cash ? data.tresorerie?.periodes : data.ventes
  const actions=cash ? [{label:'Comptes de trésorerie',to:'/tresorerie-comptes'}] : [{label:'Tableau de bord',to:'/'}]
  const context={kind:'forecast',scope:kind}
  if (cash && !Number.isFinite(balance)) return {text:'Projection indisponible. Vérifiez les comptes actifs, leur devise XOF et leurs liens comptables.',actions,context}
  const base=cash ? balance : 0
  const heading=(cash ? 'Solde comptable au '+date(data.date)+' · '+money(base) : 'CA global TTC estimé à partir du '+date(data.date))
  const rows=history?.slice(-3)
  if (!usable(rows)) return {text:heading+'\nProjection indisponible. Il faut trois périodes de 30 jours avec des opérations en XOF. Vérifiez les données manquantes ou les devises.',actions,context}
  const values=rows.map(r=>r.montant)
  const avg=mean(values), low=Math.min(...values), high=Math.max(...values)
  const points=horizons.filter(h=>!days || days===h).map(h=>({
    days:h, value:base+avg*h/30, low:base+low*h/30, high:base+high*h/30,
  }))
  const warning=cash && points.some(p=>p.value<0) ? 'Solde négatif projeté. Vérifiez les dates des règlements et les dépenses prévues.'
    : cash && points.some(p=>p.low<0) ? 'Risque de découvert si le flux le plus faible se répète.' : ''
  const explanation=[
    'Moyenne de trois périodes de 30 jours terminées hier. Les bornes répètent la période la plus faible et la plus forte. Elles ne garantissent aucun résultat.',
    cash ? 'Comptes actifs en XOF. Le calcul prolonge les flux nets comptabilisés. Les échéances futures et les impayés ne sont pas ajoutés.' : 'Ventes TTC, boutique et facturation réunies. La saisonnalité et les commandes futures ne sont pas modélisées.',
  ].join(' ')
  return {text:heading+'\n'+(cash?'Flux net moyen':'CA moyen')+' sur 30 jours · '+money(avg),actions,context,explanation,warning,
    projections:points.map(p=>({days:p.days,amount:money(p.value),negative:p.value<0,range:money(p.low)+' à '+money(p.high)}))}
}

function anomalies(data,access) {
  const rows=[], gaps=[], checks=[]
  function add(title,detail,label,to) {rows.push({title,detail,actions:[{label,to}]})}
  function change(history,key,label,limit,to) {
    const prior=history?.slice(0,3)
    const current=history?.[3]?.[key]
    if (!usable(prior,key) || !Number.isFinite(current)) {gaps.push(label);return}
    const ref=median(prior.map(r=>r[key]))
    if (ref<=0) {gaps.push(label);return}
    const delta=(current-ref)/ref
    checks.push(label)
    if ((key==='sorties'?delta:Math.abs(delta))>=limit) {
      add(label+' · '+(delta>0?'+':'')+(delta*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %',
        money(current)+' sur 30 jours contre une médiane de '+money(ref)+'. '+(key==='sorties'?'Vérifiez les virements internes et les dépenses exceptionnelles.':'Contrôlez les ventes inhabituelles et les saisies manquantes.'),'Vérifier',to)
    }
  }
  if (allowed(access,'ventes')) {
    change(data.ventes,'montant','CA TTC',0.4,'/')
    if (data.retards) {
      checks.push('impayés')
      if (data.retards.nombre>0) add('Retard d’au moins 30 jours · '+data.retards.nombre+' facture(s)',
        money(data.retards.montant)+' restant à encaisser en XOF hors boutique. Vérifiez les paiements avant relance.','Tous les retards','/factures?quick=en_retard')
    } else gaps.push('impayés')
  }
  if (allowed(access,'tresorerie')) {
    change(data.tresorerie?.periodes,'sorties','Sorties comptables',0.5,'/tresorerie-comptes')
    const cash=data.tresorerie?.solde
    if (Number.isFinite(cash)) {
      checks.push('solde')
      if (cash<0) add('Solde global négatif',money(cash)+' sur les comptes actifs. Vérifiez les rapprochements.','Voir les comptes','/tresorerie-comptes')
    } else gaps.push('solde')
  }
  return {text:['Contrôles au '+date(data.date),rows.length ? rows.length+' point(s) à vérifier' : checks.length ? 'Aucun écart signalé sur les contrôles disponibles.' : 'Aucun contrôle disponible.',
      checks.length && 'Contrôles effectués · '+checks.join(', '),gaps.length && 'Données insuffisantes · '+gaps.join(', ')].filter(Boolean).join('\n'),
    rows,explanation:'Seuils indicatifs sur les 30 derniers jours complets par rapport à la médiane des trois périodes précédentes. Variation du CA d’au moins 40 % ou hausse des sorties d’au moins 50 %. Un écart peut provenir de la saisonnalité ou d’un retard de saisie.'}
}

export async function forecastAnswer(q,access,get,context) {
  if (/^(?:mes |les )?(?:analyses? predictives?|previsions?|projections?)$/.test(q)) {
    const choices=forecastPrompts(access)
    return {text:choices.length?'Analyses disponibles\n'+choices.join('\n'):'Ces analyses ne figurent pas dans vos accès.'}
  }
  const previous=context?.kind==='forecast' ? context.scope : null
  const duration=q.match(/\b(\d+)\s*(jours?|j|mois)\b/)
  const follow=previous && /^(et )?(a |dans |sur |pour |les )?(\d+\s*(jours?|j|mois)|la tresorerie|le ca|les ventes|les anomalies)$/.test(q)
  const cash=/tresorerie|cash[ -]?flow|solde (dans|a)|decouvert/.test(q)
  const sales=/\bca\b|chiffre d.affaires|ventes/.test(q)
  let kind
  if (/anomalie|inhabituel|alerte[s]? financiere/.test(q)) kind='anomalies'
  else if (follow || /previ|proje|estim|anticip|predi|quell?e? sera|combien aur|futur|prochain|dans \d+|decouvert/.test(q) || (duration && cash)) {
    kind=cash?'tresorerie':sales?'ventes':follow?previous:null
  }
  if (!kind) return null
  if (!allowed(access,kind)) return {text:'Cette analyse ne figure pas dans vos accès.'}
  const multiple=horizons.filter(n=>new RegExp('\\b'+n+'\\b').test(q)).length>1
  const days=multiple ? null : duration ? Number(duration[1])*(duration[2]==='mois'?30:1) : /mois prochain/.test(q)?30:null
  if (kind!=='anomalies' && ((days!==null && !horizons.includes(days)) || /semaine|annee|demain|trimestre|20\d\d/.test(q))) {
    return {text:'Choisissez un horizon de 30, 60 ou 90 jours.',context:{kind:'forecast',scope:kind}}
  }
  if (kind==='ventes' && /boutique|facturation|caisse/.test(q)) return {text:'La prévision disponible porte sur le CA global TTC, tous canaux réunis.'}
  const data=await get('/dashboard',{previsions:kind})
  if (!data?.date) return {text:'Les données de prévision sont indisponibles.'}
  return kind==='anomalies' ? anomalies(data,access) : project(data,kind,days)
}
