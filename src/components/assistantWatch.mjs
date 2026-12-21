import { stockAdvice } from './stockAdvice.mjs'
const money = n => Math.round(n).toLocaleString('fr-FR')+' FCFA'
const date = s => s.slice(0,10).split('-').reverse().join('/')
const sales = a => a.includes('factures') && !a.includes('salesOnly')
const stock = a => a.includes('stock') && a.includes('produits')
const margin = a => sales(a) && a.includes('marginWatch')
const link = (label,to) => [{label,to}]
const labels = ['Mes alertes','Ruptures prévues','Risques d’impayés','Rentabilité','Rapport quotidien','Rapport hebdomadaire']

export function watchPrompts(a) {
  if (!a.includes('dashboard') || a.includes('salesOnly') || !(stock(a)||sales(a))) return []
  return labels.filter((_,i)=>[true,stock(a),sales(a),margin(a),sales(a),sales(a)][i])
}

function topic(q) {
  if (/rapport|bilan (quotidien|hebdo)/.test(q) && /hebdo|semaine|7 jours/.test(q)) return 5
  if (/rapport|bilan/.test(q) && /quotidien|journalier|du jour|hier/.test(q)) return 4
  if (/rentabil|ameliorer .*marge|marges? faibles?/.test(q)) return 3
  if (/risque|anticip|previ|prevu|couverture|reappro|bientot|prochain/.test(q)) {
    if (/rupture|stock/.test(q) && !/reappro|commander/.test(q)) return 1
    if (/impaye|retard|echeance|non.paiement/.test(q)) return 2
  }
  if (/^(?:(?:quelles sont |affiche |voir )?(?:mes |les )?)alertes?(?: automatiques?| du jour)?$/.test(q)) return 0
  return -1
}

function signals(data,a,index) {
  const rows=[]
  const add=(title,detail,actions=[])=>rows.push({title,detail,actions})
  if ((!index||index===2) && sales(a) && data.echeances) {
    const names=['','Retard ≥ 30 jours','Retard de 1 à 29 jours','Échéance sous 7 jours, aujourd’hui inclus']
    for (const r of data.echeances) {
      const late=Number(r.niveau)!==3
      add(names[r.niveau]+' · '+r.nombre+' facture(s)', money(r.montant)+(late?' · Vérifiez les règlements avant relance.':' · Confirmez la date de règlement.'),
        late?link('Tous les retards','/factures?quick=en_retard'):link('Encours','/factures?quick=encours'))
    }
    if (index===2) for (const r of data.priorites) add(r.numero+' · '+money(r.reste_a_payer),'Échéance le '+date(r.date_echeance))
  }
  if ((!index||index===1) && stock(a) && data.stock?.nombre) {
    add(data.stock.nombre+' référence(s) à surveiller','Contrôlez les commandes en cours et les délais fournisseurs.',[...link('Consulter le stock','/stock'),...link('Réapprovisionnement','/stock?tab=reappro')])
    for (const p of data.stock.articles.slice(0,index?6:2)) {
      add(p.reference+' · '+p.libelle,'Stock libre '+Number(p.restant).toLocaleString('fr-FR')+' · '+stockAdvice(p))
    }
  }
  const m=data.marges
  if ((!index||index===3) && margin(a) && m) {
    if (m.nombre) add(m.nombre+' référence(s) à faible marge','Examinez les remises et renégociez les coûts d’achat.',link('Pilotage','/pilotage'))
    if (m.sans_cout) add(m.sans_cout+' ligne(s) sans coût exploitable','Complétez les coûts avant de conclure sur la marge.',link('Produits','/produits'))
    if (index===3) {
      if (m.total.marge!=null) {
        const rate=m.total.ventes>0?' · '+(100*m.total.marge/m.total.ventes).toFixed(1)+' % du CA HT couvert':''
        add('Marge brute estimée · '+money(m.total.marge),money(m.total.ventes)+' de ventes HT avec coût connu'+rate)
        if (!m.nombre) add('Aucune marge faible sur les coûts connus','Préservez les marges en contrôlant les remises avant validation.')
      } else add('Marge indisponible','Aucune vente avec coût exploitable sur les 30 derniers jours complets.')
      for (const p of m.articles) add(p.reference+' · '+money(p.ventes-p.cout)+' de marge',+p.ventes<+p.cout?'Vérifiez les ventes sous le coût d’achat.':'Comparez le prix net après remise au coût d’achat.')
    }
  }
  return rows
}

export function summary(data,a) {
  const rows=signals(data,a,0)
  return rows[0]?.title || 'Aucune alerte sur les indicateurs disponibles'
}

export async function watchAnswer(q,a,get) {
  const index=topic(q)
  if (index<0) return null
  if (!watchPrompts(a).includes(labels[index])) return {text:'Cette analyse ne figure pas dans vos accès.'}
  const data=await get('/dashboard',{veille:index===5?'semaine':index===4?'jour':'alertes'})
  const report=data?.rapport
  if (!data?.date || (index>=4&&!report) || (index===1&&!data.stock) || (index===2&&!data.echeances) || (index===3&&!data.marges)) return {text:'Analyse indisponible pour ce périmètre.'}
  const rows=signals(data,a,index>=4?0:index)
  let text=labels[index]+' · '+date(data.date)
  if (report) {
    const diff=report.ca-report.precedent
    text+='\nCA TTC du '+date(report.debut)+' au '+date(report.fin)+' · '+money(report.ca)
    text+='\nPériode précédente · '+money(report.precedent)+' ('+(diff>0?'+':'')+money(diff)+')'
    text+=diff<0?'\nComparez les ventes boutique et facturation pour localiser le recul.':diff>0?'\nIdentifiez les ventes qui expliquent la progression.':'\nCA stable sur les deux périodes.'
    text+='\nPriorités actuelles'
  }
  if (!rows.length) text+='\nAucune alerte sur les indicateurs disponibles.'
  const explanation=[
    report?'CA global XOF sur les derniers jours complets, comparé à la même durée précédente. Les alertes reflètent la situation actuelle.':'',
    sales(a)&&(!index||index===2||report)?'Encours XOF hors boutique et avoirs. Priorité selon l’échéance, sans estimation de probabilité. Jusqu’à quatre références par ordre d’échéance.':'',
    stock(a)&&(!index||index===1||report)?'Stock libre tous dépôts, réservations déduites. Seuil atteint ou couverture ≤ 14 jours au rythme des sorties des 30 derniers jours complets, hors livraisons futures. La quantité proposée complète le stock libre jusqu’au plus élevé des deux objectifs, 30 jours de sorties ou le seuil de pilotage majoré du stock de sécurité. Extrait des références prioritaires.':'',
    margin(a)&&(!index||index===3||report)?'Marge indicative sur 30 jours complets en XOF, ventes HT après remises moins coûts d’achat actuels connus, hors charges et avoirs. Seuil de surveillance de 15 % du CA HT.':''
  ].filter(Boolean).join(' ')
  return {text,rows,explanation,source:'SAYTU AI · Veille'}
}
