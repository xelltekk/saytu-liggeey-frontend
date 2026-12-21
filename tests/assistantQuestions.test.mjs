import test from 'node:test'
import assert from 'node:assert/strict'
import { businessAnswer, intent, suggestions } from '../src/components/assistantQuestions.mjs'

test('natural questions route to the correct source', () => {
  for (const [q,key] of [
    ['Quels produits dois-je commander ?', 'stock'],['Qui dois-je relancer aujourd’hui ?', 'tasks'],
    ['Quelles factures sont en retard ?', 'invoices'],['Quel est mon chiffre d’affaires ce mois ?', 'sales'],
    ['Quels devis sont à relancer ?', 'devis'], ['Comment négocier un délai ?', 'general'],
  ]) assert.equal(intent(q),key)
})
test('no requests outside the user scope or automatic transmission of an open question', async () => {
  for (const q of ['Mon CA','Mes prospects','Qui relancer ?', 'Mes devis', 'Comment négocier ?', 'Supprime une facture']) {
    const r=await businessAnswer(q,['stock'],()=>assert.fail('unexpected API call'))
    assert.ok(r.text || r.review)
  }
  assert.deepEqual(suggestions(['stock']),['Quels produits commander ?'])
})
test('stock includes only the requested rows and estimated budget', async () => {
  const get = async (url,params) => {
    assert.equal(url,'/stocks/reapprovisionnement')
    assert.equal(params.periode_jours,30)
    return {data:[{id:1,niveau:'rupture',quantite_recommandee:3,budget_estime:600,stock_disponible:0,unite:"pièce"},{niveau:'alerte',quantite_recommandee:0,budget_estime:10}]}
  }
  const r=await businessAnswer('Quels produits commander ?',['stock'],get)
  assert.equal(r.rows.length,1)
  assert.match(r.text,/600 FCFA/)
  assert.match(r.rows[0].detail,/3 pièces · Stock épuisé/)
  assert.deepEqual(r.rows[0].actions,[])
})
test('due today uses the sales worklist including earlier overdue tasks', async () => {
  const r=await businessAnswer('Quels clients relancer aujourd’hui ?', ['prospection'], async (url,params)=>{
    assert.equal(params.due_today,1)
    assert.equal(url,'/prospection/actions')
    return {total:8,data:[{id:7,client:{nom:'Test'},objet:'Rappel'}]}
  })
  assert.equal(r.rows[0].actions[0].to,'/prospection/actions/7')
  assert.match(r.text,/8/)
})
test('a quote can prefill a follow-up only with create rights', async () => {
  const get=async()=>({a_relancer:1,montant_a_relancer:49,relances_prioritaires:[{id:8,numero:'DV-9',client:{id:5,nom:'Test'}}]})
  for (const allowed of [true,false]) {
    const r=await businessAnswer('Devis à relancer',allowed?['devis','createTask']:['devis'],get)
    assert.equal(r.rows[0].actions[1].reference,'DV-9')
    assert.equal(r.rows[0].actions[2]?.to.query.client_id,allowed?5:undefined)
  }
})
test('finance respects hidden balances and unsupported periods',async()=>{
  const r=await businessAnswer('Factures en retard',['factures'],async url=>url.endsWith('stats')?{montant_retard:null}:{total:1,data:[{id:5,numero:'F-5'}]})
  assert.doesNotMatch(r.text,/FCFA/)
  assert.equal(r.rows[0].actions[1].kind,'paiement')
  assert.match((await businessAnswer('CA du mois dernier',['factures'],()=>assert.fail())).text,/période/)
  assert.match((await businessAnswer('CA du mois',['factures'],async()=>({ca_mois:300}))).text,/300 FCFA/)
})

test('CA du tableau de bord, canaux et périodes', async () => {
  const ask = q => businessAnswer(q,['factures','dashboard'],async (url,params)=>{
    assert.equal(url,'/dashboard')
    assert.deepEqual(params,{indicateurs:1})
    return {kpi:{ca_mois:323150,ca_boutique_mois:65000,ca_facturation_mois:258150,ca_annee:640000,ca_boutique_annee:0,ca_facturation_annee:640000}}
  })
  const all = await ask('CA du mois')
  assert.match(all.text,/global.*323\s150.*\n.*boutique.*65\s000.*\n.*facturation.*258\s150/)
  assert.equal(all.actions.at(-1).to,'/factures?quick=ca_mois')
  assert.match((await ask('Ventes en boutique cette année')).text,/^CA boutique TTC de l’année · 0 FCFA$/)
  assert.match((await ask('CA facturation annuel')).text,/^CA facturation.*640\s000 FCFA$/)
  assert.doesNotMatch((await ask('CA global')).text,/boutique|facturation/)
})

test('un montant masqué ne devient ni zéro ni le CA d’un autre canal', async () => {
  const hidden = await businessAnswer('CA boutique',['factures','dashboard'],async()=>({kpi:{ca_mois:30,ca_boutique_mois:null}}))
  assert.match(hidden.text,/indisponible/)
  const own = await businessAnswer('CA du mois',['factures','dashboard','salesOnly'],async url=>{
    assert.equal(url,'/factures/stats')
    return {ca_mois:123}
  })
  assert.match(own.text,/^CA facturation TTC du mois · 123 FCFA$/)
  const due = await businessAnswer('Reste à encaisser',['factures'],async url=>url.endsWith('stats')?{encours_total:456.8}:{total:2,data:[]})
  assert.match(due.text,/457 FCFA/)
})
