import test from 'node:test'
import assert from 'node:assert/strict'
import { briefing, respond, prompts } from '../src/components/assistantCopilot.mjs'

const access = ['dashboard','clients','factures','devis','stock','prospection']
const dashboard = {
  top_clients:[{id:4,nom:'Alpha',ca_total:230,nb_factures:3},{id:9,nom:'Beta',ca_total:100,nb_factures:1}],
  ca_mensuel:{labels:['Nov','Déc'],data:[100,150],boutique:[0,30],facturation:[100,120]},
  kpi:{ca_mois:150,ca_boutique_mois:30,ca_facturation_mois:120,ca_annee:250,ca_boutique_annee:30,ca_facturation_annee:220},
}
const invoice = {id:18,numero:'FA-18',client_id:4,type:'standard',reste_a_payer:'50.80'}
async function get(url,params) {
  if (url==='/dashboard') return dashboard
  if (url==='/factures') {
    assert.equal(params.client_id,4)
    assert.equal(params.source,'facturation')
    return {total:1,data:[invoice]}
  }
  assert.fail(url)
}
const ask = (q,c) => respond(q,access,get,c)
const noRequest = () => assert.fail('unexpected request')

test('follow-ups retain period or channel without mixing the channels',async()=>{
  const start=await ask('CA du mois')
  const annual=await ask('Et cette année ?',start.context)
  assert.match(annual.text,/250 FCFA/)
  const shop=await ask('Et en boutique ?',annual.context)
  assert.match(shop.text,/boutique TTC de l’année/)
  const billing=await ask('Et la facturation ?',shop.context)
  assert.match(billing.text,/220 FCFA/)
  assert.match((await ask('Et ce mois ?',billing.context)).text,/120 FCFA/)
})
test('month comparison uses complete previous month and accounts for zero',async()=>{
  const change=await ask('Comment évolue mon CA ?')
  assert.match(change.text,/\+50 %/)
  const prior=await ask('Et le mois dernier ?',change.context)
  assert.match(prior.text,/Nov · 100 FCFA/)
  assert.match((await ask('Et en boutique ?',prior.context)).text,/Nov · 0 FCFA/)
  assert.match((await ask('Compare mon CA au mois dernier')).text,/à ce jour.*\n.*complet.*\n.*\+50 %/)
  assert.doesNotMatch((await ask('Évolution du CA boutique')).text,/%|Infinity|NaN/)
  assert.match((await respond('Compare mon CA annuel',access,noRequest)).text,/indisponible/)
})
test('ranking, outstanding invoice then draft with its reference',async()=>{
  const top=await ask('Qui est mon meilleur client ?')
  assert.equal(top.rows.length,1)
  assert.match(top.rows[0].title,/Alpha/)
  const balance=await ask('Et combien me doit-il ?',top.context)
  assert.match(balance.text,/51 FCFA/)
  assert.ok(prompts(access,balance.context).includes('Prépare-lui une relance'))
  const draft=await ask('Prépare-lui une relance',balance.context)
  assert.equal(draft.reference,'FA-18')
  assert.equal(draft.topic,'paiement')
  assert.match((await ask('Et le deuxième ?',top.context)).rows[0].title,/Beta/)
})
test('ambiguous, absent or partial records never generate guessed amounts',async()=>{
  const list=await ask('Top 2 clients')
  assert.equal(list.rows.length,2)
  for (const context of [null,list.context]) assert.match((await respond('Combien me doit-il ?',access,noRequest,context)).text,/Sélectionnez/)
  for (const data of [{data:[invoice],total:2},{data:[{...invoice,client_id:8}],total:1},{data:[{...invoice,type:'avoir'}],total:1}]) {
    const result=await respond('Combien me doit le premier ?',access,async()=>data,list.context)
    assert.doesNotMatch(result.text,/FCFA/)
  }
})
test('commercial and stock profiles cannot reuse a privileged context',async()=>{
  const {context}=await ask('Mon meilleur client')
  for (const scope of [['stock'],[...access,'salesOnly']]) {
    for (const q of ['Mon meilleur client','Compare le CA au mois dernier','Combien me doit-il ?']) {
      assert.match((await respond(q,scope,noRequest,context)).text,/profil/)
    }
  }
})
test('briefing tolerates an unavailable module and respects permissions',async()=>{
  const answer=await respond('Quelles sont mes priorités ?', ['stock'],async()=>({resume:{rupture:3,total:3}}))
  assert.match(answer.text,/arrivages/)
  const calls=[]
  const b=await briefing(['salesOnly','factures','prospection','devis'],async url=>{
    calls.push(url)
    if (url==='/devis/stats') throw new Error('offline')
    return {late:2,blocked:0}
  })
  assert.deepEqual(calls,['/prospection/assistant','/devis/stats'])
  assert.match(b.warning,/devis/)
  assert.equal(b.items.length,1)
  assert.match(b.items[0].title,/retard · 2/)
  const stock=await briefing(['stock'],async url=>{
    assert.equal(url,'/stocks/alerts')
    return {resume:{rupture:0,total:0}}
  })
  assert.match(stock.text,/Aucune alerte/)
})
test('general questions require review and mutations stay blocked',async()=>{
  assert.equal((await respond('Comment fidéliser mes meilleurs clients ?',access,noRequest)).review,true)
  assert.match((await respond('Supprime ses factures',access,noRequest)).text,/Aucune modification/)
})

test('une comparaison suit les canaux, une période explicite sélectionne un seul montant',async()=>{
  const first=await ask('Compare mon CA au mois dernier')
  const shop=await ask('Et en boutique ?',first.context)
  assert.match(shop.text,/CA boutique TTC\nDéc à ce jour · 30 FCFA\nNov complet · 0 FCFA\nÉcart/)
  const billing=await ask('Même chose pour la facturation',shop.context)
  assert.match(billing.text,/facturation TTC[\s\S]*\+20 %/)
  const all=await ask('Et au global ?',billing.context)
  assert.match(all.text,/global TTC[\s\S]*\+50 %/)
  const last=await ask('Et le mois dernier ?',shop.context)
  assert.equal(last.text,'CA boutique TTC · Nov · 0 FCFA')
  assert.equal((await ask('Et la facturation ?',last.context)).text,'CA facturation TTC · Nov · 100 FCFA')
  assert.match((await ask('Et cette année ?',billing.context)).text,/220 FCFA$/)
  assert.match((await ask('Et ce mois ?',shop.context)).text,/30 FCFA$/)
  assert.match((await ask('Et en pourcentage ?',billing.context)).text,/\+20 %/)
  assert.match((await respond('Et en boutique ?',['factures','salesOnly'],noRequest,first.context)).text,/profil/)
  assert.match((await respond('Et la semaine dernière ?',access,noRequest,first.context)).text,/indisponible/)
})
test('les raccourcis de stock consultent les alertes même sans consommation récente',async()=>{
  const data=[{id:1,niveau:'rupture',stock_total:0,libelle:'Article sans sorties',unite:'pièce',seuil_pilotage:0},{id:2,niveau:'critique'}]
  const alerts=async(url,params)=>{
    assert.equal(url,'/stocks/alerts')
    return {resume:{rupture:1,total:2,critique:1},data:data.filter(p=>!params.niveau || params.niveau===p.niveau)}
  }
  const b=await briefing(['stock'],alerts)
  assert.deepEqual(b.items.map(x=>x.title),['Ruptures de stock · 1','Alertes de stock · 2'])
  const out=await respond(b.items[0].question,['stock'],alerts)
  assert.equal(out.rows[0].title,'Article sans sorties')
  assert.deepEqual(out.rows[0].actions,[])
  assert.match(out.rows[0].detail,/Stock · 0 pièce/)
  assert.equal((await respond(b.items[1].question,['stock'],alerts)).rows.length,2)
  assert.equal((await respond('Et les critiques ?',access,alerts,out.context)).rows.length,1)
  assert.equal((await respond('Toutes les alertes ?',access,alerts,out.context)).rows.length,2)
  assert.match((await respond('Et les ruptures ?',access,async()=>({data:[],resume:{rupture:1}}),out.context)).text,/indisponible/)
  assert.match((await respond('Et les ruptures ?',['devis'],noRequest,out.context)).text,/accès/)
})
test('le sujet change sans réutiliser les chiffres du CA',async()=>{
  const sale=await ask('Compare mon CA au mois dernier')
  const quotes=await respond('Et les devis à relancer ?',access,async url=>{
    assert.equal(url,'/devis/stats')
    return {a_relancer:1,montant_a_relancer:21}
  },sale.context)
  assert.match((await respond('Et ceux acceptés ?',access,async()=>({acceptes_a_facturer:2,montant_total_acceptes:45}),quotes.context)).text,/45 FCFA/)
  const late=await respond('Et celles échues ?',access,async(url,p)=>{
    if (url==='/factures/stats') return {montant_retard:5}
    assert.equal(p.quick,'en_retard')
    return {data:[],total:0}
  },{kind:'invoices'})
  assert.match(late.text,/Factures en retard/)
})
