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
    assert.equal(params.periode_jours,90)
    return {data:[{id:1,niveau:'rupture',quantite_recommandee:3,budget_estime:600},{niveau:'alerte',quantite_recommandee:1,budget_estime:10}]}
  }
  const r=await businessAnswer('Mes ruptures',['stock'],get)
  assert.equal(r.rows.length,1)
  assert.match(r.text,/600 FCFA/)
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
