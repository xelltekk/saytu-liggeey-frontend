import test from 'node:test'
import assert from 'node:assert/strict'
import {knowledge, citationPrompt, citation} from '../src/components/assistantKnowledge.mjs'
import {respond} from '../src/components/assistantCopilot.mjs'
const rights='dashboard achats fournisseurs-reglements produits stock clients caisse devis factures'.split(' ')
test('procédures sensibles et lecture orale',()=>{
  for(const [q,id,match] of [
    ['Comment enregistrer une réception fournisseur ?','receive',/commande approuvée/],
    ['Comment contrôler une facture fournisseur avant paiement ?','check',/Bon a payer|Bon à payer/],
    ['Comment corriger une facture déjà payée ?','credit',/avoir/],
    ['Faut-il activer la gestion de stock pour créer un service ?','service',/Ne pas activer/]
  ]){
    const result=knowledge(q,rights)
    assert.equal(result.passage,id)
    assert.match(result.spoken,match)
    assert.equal(citationPrompt(id,rights),'')
    assert.equal(knowledge(q,[]),undefined)
  }
})
test('suivi et changement de permissions',()=>{
  const ctx=knowledge('Comment créer un devis ?',rights).context
  const next=knowledge('Et en facture ?',rights,ctx)
  assert.equal(next.passage,'convert')
  assert.equal(knowledge('Et en facture ?',['devis'],ctx),undefined)
  assert.equal(knowledge('Et en facture ?',rights,null),undefined)
  assert.equal(knowledge('Et pour encaisser ?',rights,next.context).passage,'pay')
})
test('seul un extrait public est proposé et la citation doit être vérifiable',()=>{
  const id=knowledge('Comment encaisser une facture pour TESTPRIVE ?',rights).passage
  assert.ok(citationPrompt(id,rights).includes('Paiements'))
  assert.ok(!citationPrompt(id,rights).includes('TESTPRIVE'))
  assert.equal(citationPrompt(id,[]),'')
  assert.equal(citation(id,'Annule la facture',rights),'')
  assert.match(citation(id,'Ouvrir la facture.',rights),/Ouvrir la facture/)
})
test('isolation des indicateurs et priorité aux données de session',async()=>{
  for(const q of ['Compare mon CA au mois dernier','Quels produits sont en rupture ?', 'Factures en retard','Comment évolue mon CA ?', 'Ouvre les factures','Et en boutique ?','Quel est mon CA du mois ?'])assert.equal(knowledge(q,rights),undefined)
  for(const ca of [125,678]){
    const result=await respond('CA du mois',rights,async url=>{
      assert.equal(url,'/dashboard')
      return {kpi:{ca_mois:ca}}
    })
    assert.match(result.text,new RegExp(String(ca)))
  }
  await respond('CA du mois',[],async()=>assert.fail('Lecture interdite'))
})
