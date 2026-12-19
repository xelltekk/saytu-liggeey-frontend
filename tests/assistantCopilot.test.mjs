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
  const answer=await respond('Quelles sont mes priorités ?', ['stock'],async()=>({kpis:{ruptures:3}}))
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
    assert.equal(url,'/stocks/summary')
    return {kpis:{ruptures:0,alertes:0}}
  })
  assert.match(stock.text,/Aucune alerte/)
})
test('general questions require review and mutations stay blocked',async()=>{
  assert.equal((await respond('Comment fidéliser mes meilleurs clients ?',access,noRequest)).review,true)
  assert.match((await respond('Supprime ses factures',access,noRequest)).text,/Aucune modification/)
})
