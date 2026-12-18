import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dashboardInsights, stockInsights, coverageInsights, quoteInsights, salesInsights } from '../src/components/saytuInsights.mjs'

test('dashboard isolates roles and prioritizes overdue invoices', () => {
  const k = { factures_en_retard: 3, encours_total: 200, devis_en_cours: 6, stock_alertes: 1 }
  assert.equal(dashboardInsights(k, 'business')[0].target, '/factures?quick=en_retard')
  assert.deepEqual(dashboardInsights(k, 'commercial').map(i => i.scenario), ['portefeuille'])
  assert.deepEqual(dashboardInsights(k, 'stock').map(i => i.scenario), ['disponibilite'])
  assert.deepEqual(dashboardInsights({}, 'business'), [])
})
test('quotes point to the correct existing filters', () => {
  assert.deepEqual(quoteInsights({a_relancer:2,acceptes_a_facturer:3,brouillons:4,decides:5,refuses:1})
    .map(i => i.target), ['a_relancer','acceptes_a_facturer','brouillon','refuse'])
  assert.deepEqual(quoteInsights({decides:0}), [])
})
test('stock highlights shortages before thresholds', () => {
  assert.deepEqual(stockInsights({ruptures:1,alertes:2}).map(i=>i.target), ['alertes','reappro'])
})
test('restocking sorts by available stock and coverage without modifying rows', () => {
  const rows = [null,8,2].map((d,i)=>({libelle:'P'+i,couverture_jours:d,quantite_recommandee:3,stock_disponible:1}))
  assert.match(coverageInsights(rows)[0].detail,/P2/)
  assert.equal(rows[0].libelle,'P0')
  rows[1].stock_disponible=0
  assert.match(coverageInsights(rows)[0].detail,/P1/)
  assert.deepEqual(coverageInsights([{quantite_recommandee:0}]),[])
})
test('sales isolates unassigned tasks and does not count late tasks twice', () => {
  const insights=salesInsights({items:[{a_faire:'2',bloquees:1,retard:2,terminees:4},{en_cours:1}],non_affectees:2})
  assert.match(insights[1].detail,/2 sur 4.*50 %/)
  assert.equal(insights[2].target,'unassigned')
  assert.match(insights[3].detail,/4 actions/)
  assert.doesNotMatch(insights[3].detail,/CA TTC/)
})
