import test from 'node:test'
import assert from 'node:assert/strict'
import {knowledge} from '../src/components/assistantKnowledge.mjs'
import {documents} from '../src/components/saytuGuide.mjs'
const rights=['stock','factures','devis']
for(const [ids,examples] of [
  [['coverage','quantity','reorder'],['Comment limiter les ruptures dans une petite boutique ?','Que faire pour éviter une rupture de stock ?','Comment anticiper les ruptures en boutique ?']],
  [['unpaid','follow'],['Comment relancer un client en retard ?','Je veux savoir comment recouvrer une facture impayée','Comment réduire les impayés ?']],
  [['convert','pay'],['Comment convertir un devis accepté en facture puis l’encaisser ?']],
  [['reserve'],['Comment éviter de vendre deux fois le même produit ?','Comment mettre un article de côté pour un client ?']],
]){
  test('Passages vérifiés du guide '+ids.join(', '),()=>{
    for(const q of examples){
      const r=knowledge(q,rights)
      assert.ok(r?.explanation?.includes('Réponse locale'),q)
      for(const id of ids)assert.ok(r.text.includes(documents.find(d=>d.id===id).text),id)
      assert.deepEqual(r.related.map(link=>knowledge(link.q,rights)?.passage),ids)
      assert.equal(r.review,undefined)
      assert.equal(knowledge(q,[])?.actions,undefined)
      assert.equal(knowledge(q,[])?.related,undefined)
    }
  })
}
test('Aucun extrait multi-rubrique sans tous les droits',()=>{
  for(const access of [['factures'],['devis']]){
    const r=knowledge('Comment convertir un devis en facture et enregistrer le paiement ?',access)
    assert.match(r.text,/accès/)
    assert.equal(r.context,undefined)
  }
})
test('Le guide ne remplace pas les données réelles',()=>{
  for(const q of ['Quels produits sont en rupture ?','Combien on me doit ?','Relance la facture F-75','Quel est mon CA ce mois-ci ?','Comment relancer un client en retard ? contact@exemple.org']){
    assert.equal(knowledge(q,rights),undefined,q)
  }
})
