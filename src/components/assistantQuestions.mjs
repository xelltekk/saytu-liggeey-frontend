import { stockAdvice } from './stockAdvice.mjs'
import { answer } from './saytuAi.mjs'

const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const money = n => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' FCFA'
const date = value => value ? String(value).slice(0,10).split('-').reverse().join('/') : ''
const link = (label, to) => ({ label, to })
const noAccess = { text: 'Cette rubrique ne figure pas dans vos accès. Essayez une suggestion disponible.' }
const more = (total, shown) => total > shown ? ' · ' + shown + ' affichés' : ''

export function intent(question) {
  const q = normalize(question)
  if (/^(comment|pourquoi|explique|quelle strategie|quelles bonnes pratiques|aide.moi a comprendre)\b/.test(q)) return 'general'
  if (/^(supprim|modifi|annul|envoie|valid|paie|regle)/.test(q)) return 'unsupported'
  if (/redig|ecris|ecrire|brouillon de relance|prepare.*(relance|message|rappel)/.test(q)) return 'draft'
  if (/stock|produits?.*epuise|produit.*(command|achet|rupture)|rupture|reappro|que (dois.je )?commander|articles?.*commander/.test(q)) return 'stock'
  if (/devis|offres? (accep|envoy)/.test(q)) return 'devis'
  if (/chiffre d.affaire|\bca\b|ventes? (du mois|ce mois|en boutique|boutique|en caisse|cette annee|globales?)/.test(q)) return 'sales'
  if (/impay|facture|encaisser|creance|doivent de l.argent|recouvr/.test(q)) return 'invoices'
  if (/prospect|resume|bilan|priorite/.test(q) && !/relanc/.test(q)) return 'summary'
  if (/relanc|appeler|contacter|rappel|tache|action|bloqu|retard/.test(q)) return 'tasks'
  return 'unknown'
}

export function suggestions(access) {
  return [
    access.includes('prospection') && 'Qui relancer aujourd’hui ?',
    access.includes('stock') && 'Quels produits commander ?',
    access.includes('devis') && 'Devis à relancer',
    access.includes('factures') && !access.includes('salesOnly') && 'Factures en retard',
    access.includes('factures') && 'CA du mois',
    access.includes('prospection') && 'Mes prospects',
  ].filter(Boolean)
}

function documentRow(doc, kind, access) {
  const invoice = kind === 'paiement'
  const reference = String(doc.numero || '')
  const due = date(invoice ? doc.date_echeance : doc.date_validite)
  const actions = [link('Ouvrir', (invoice ? '/factures/' : '/devis/') + doc.id)]
  if (reference) actions.push({ label: 'Brouillon', kind, reference })
  if (access.includes('createTask') && doc.client?.id) {
    actions.push(link('Planifier', { path:'/prospection/actions/nouveau', query:{
      client_id: doc.client.id, from:'assistant', document: invoice ? 'facture' : 'devis', reference,
    } }))
  }
  return { title: doc.client?.nom || reference || 'Document', detail: [reference, due && (invoice ? 'Échéance ' : 'Validité ') + due].filter(Boolean).join(' · '), actions }
}

export async function businessAnswer(question, access, get) {
  const q = normalize(question)
  const kind = intent(q)
  const module = { sales:'factures', invoices:'factures', tasks:'prospection', summary:'prospection', stock:'stock', devis:'devis' }[kind]
  if ((module && !access.includes(module)) || (kind === 'invoices' && access.includes('salesOnly'))) return noAccess
  if (kind === 'general' || kind === 'unknown') return { review:true }
  if (kind === 'unsupported') return { text:'Aucune modification effectuée. Ouvrez le dossier concerné pour confirmer cette opération.' }
  if (kind === 'draft') {
    const payment = /facture|paiement|reglement/.test(q)
    if (!access.includes('prospection') && !access.includes(payment ? 'factures' : 'devis')) return noAccess
    return answer(question, {})
  }
  if (/hier|semaine derniere|mois (dernier|precedent)|annee derniere|trimestre|\d+ jours|\b20\d\d\b/.test(q)) {
    return { text:'Cette période nécessite un filtre dans la rubrique. Aucun total partiel ne vous est présenté.', actions:[link('Ouvrir la rubrique','/'+module)] }
  }
  if (kind === 'stock') {
    if (/valeur|valorisation/.test(q)) {
      const { kpis } = await get('/stocks/summary')
      return {text:kpis?.valeur_stock == null ? 'Valeur indisponible.' : 'Valeur du stock · '+money(kpis.valeur_stock), actions:[link('Voir la valorisation','/stock?tab=valorisation')]}
    }
    if (/rupture|epuise|alerte|critique/.test(q)) {
      const level = /rupture|epuise/.test(q) ? 'rupture' : /critique/.test(q) ? 'critique' : null
      const {data,resume} = await get('/stocks/alerts',level ? {niveau:level} : {})
      const label = level==='rupture' ? 'Références en rupture' : level ? 'Stocks critiques' : 'Alertes de stock'
      const actions = [link('Voir les alertes','/stock?tab=alertes')]
      if (!Array.isArray(data) || data.length!==resume?.[level || 'total'] || (level && data.some(p=>p.niveau!==level))) {
        return {text:'Liste des alertes indisponible. Consultez le module Stock.',actions}
      }
      const rows = data.map(p=>({
        title:p.libelle, detail:[p.reference,p.niveau_label,(p.stock_disponible == null ? 'Stock · '+p.stock_total : 'Disponible · '+p.stock_disponible)+' '+p.unite,'Seuil · '+p.seuil_pilotage,stockAdvice(p)].join(' · '),
        actions:access.includes('produits') ? [link('Fiche produit','/produits/'+p.id)] : [],
      }))
      return {text:label+' · '+rows.length+more(rows.length,5),rows:rows.slice(0,5),actions,
        guide:['stock',level==='rupture'?'ruptures':'seuils']}
    }
    const result = await get('/stocks/reapprovisionnement', { periode_jours:30 })
    const rows = result.data.filter(p => Number(p.quantite_recommandee) > 0)
    const budget = rows.reduce((sum,p)=>sum+Number(p.budget_estime || 0),0)
    return {
      text: 'Références à commander' + ' · ' + rows.length + more(rows.length,5) +
        (rows.length ? '\nBudget estimé HT · '+money(budget)+'\nCalcul sur 30 jours complets, après déduction des réservations. Vérifiez les livraisons en attente.' : ''),
      rows: rows.slice(0,5).map(p=>({
        title: p.libelle, detail: [p.reference,'Disponible · '+p.stock_disponible,stockAdvice(p)].filter(Boolean).join(' · '),
        actions: access.includes('produits') ? [link('Fiche produit','/produits/'+p.id)] : [],
      })),
      actions: [link('Réapprovisionnement','/stock?tab=reappro'),link('Voir les alertes','/stock?tab=alertes')],
      guide:['stock','couverture'],
    }
  }
  if (kind === 'devis') {
    const s = await get('/devis/stats')
    if (/accept|facturer/.test(q)) return { text:'Devis acceptés à facturer · '+s.acceptes_a_facturer+' · '+money(s.montant_total_acceptes), actions:[link('Voir les devis','/devis?suivi=acceptes_a_facturer')],guide:['devis','facturation'] }
    if (/taux|conversion|transform/.test(q)) return {text:s.decides ? 'Acceptation · '+s.taux_acceptation+' % sur '+s.decides+' décisions. Transformation · '+s.taux_transformation+' %.' : 'Pas encore de décision.',actions:[link('Voir les devis','/devis')],guide:['devis','conversion']}
    if (/brouillon|envoye|en attente/.test(q)) {
      const draft = q.includes('brouillon')
      return {text:draft ? 'Brouillons · '+s.brouillons : 'Devis envoyés · '+s.envoyes,actions:[link('Voir les devis','/devis?statut='+(draft?'brouillon':'envoye'))]}
    }
    const docs = (s.relances_prioritaires || []).slice(0,5)
    return {text:'Devis envoyés à relancer · '+s.a_relancer+more(s.a_relancer,docs.length)+'\nValidité dépassée ou échéance sous 7 jours · '+money(s.montant_a_relancer)+' TTC',
      rows:docs.map(d=>documentRow(d,'devis',access)),actions:[link('Toutes les relances','/devis?suivi=a_relancer')],guide:['devis','relances']}
  }
  if (kind === 'sales') {
    const year = /annee|annuel/.test(q)
    const period = year ? 'annee' : 'mois'
    const company = access.includes('dashboard') && !access.includes('salesOnly')
    const stats = company ? (await get('/dashboard', { indicateurs:1 })).kpi : await get('/factures/stats', { source:'facturation' })
    const channels = [
      ['global', /global|total|ensemble/.test(q), company ? stats['ca_'+period] : null],
      ['boutique', /boutique|caisse|comptoir/.test(q), company ? stats['ca_boutique_'+period] : null],
      ['facturation', /factur/.test(q), stats[(company ? 'ca_facturation_' : 'ca_')+period]],
    ]
    const explicit = channels.some(([,requested]) => requested)
    const visible = channels.filter(([,requested,n]) => (!explicit || requested) && n != null)
    if (!visible.length) return {text:'Montant indisponible pour votre profil.'}
    const actions = []
    if (company) actions.push(link('Tableau de bord','/'))
    if (visible.some(([label]) => label === 'facturation')) {
      actions.push(link('Voir les factures',access.includes('salesOnly') ? '/factures' : '/factures?quick=ca_'+period))
    }
    return {text:visible.map(([label,,n]) => 'CA '+label+' TTC '+(year ? 'de l’année' : 'du mois')+' · '+money(Math.round(n))).join('\n'), actions}
  }
  if (kind === 'invoices') {
    const params = { source:'facturation' }
    const late = /retard|echue|depasse/.test(q)
    const quick = late ? 'en_retard' : 'impayees'
    const [s,list] = await Promise.all([
      get('/factures/stats',params),
      get('/factures',{...params,quick,per_page:5}),
    ])
    const amount = late ? s.montant_retard : s.encours_total
    return {text:(late?'Factures en retard':'Factures impayées')+' · '+list.total+more(list.total,list.data.length)+(amount==null?'':'\nReste à encaisser · '+money(Math.round(amount))),
      rows:list.data.map(d=>documentRow(d,'paiement',access)),actions:[link('Voir la liste','/factures?quick='+quick)]}
  }
  if (kind === 'tasks') {
    const blocked = /bloqu/.test(q), late = /retard/.test(q)
    const params = blocked ? {statut:'bloquee'} : late ? {overdue:1} : {due_today:1}
    const list = await get('/prospection/actions',{...params,worklist:1,per_page:5})
    return {text:(blocked?'Actions bloquées':late?'Actions en retard':'Actions dues aujourd’hui ou en retard')+' · '+list.total+more(list.total,list.data.length),
      rows:list.data.map(a=>({title:a.client?.nom || a.objet,detail:[a.client && a.objet,date(a.date_relance || a.date_action)].filter(Boolean).join(' · '),actions:[link('Voir la tâche','/prospection/actions/'+a.id)]})),
      actions:[link('Suivi commercial','/prospection/suivi')],guide:['prospection',blocked?'blocages':late?'retards':'bilan']}
  }
  return { ...answer(question,await get('/prospection/assistant')), actions:[link('Ouvrir la prospection','/prospection')] }
}
