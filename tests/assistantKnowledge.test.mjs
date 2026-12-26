import {documents} from '../src/components/saytuGuide.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {knowledge, citationPrompt, citation, localStep} from '../src/components/assistantKnowledge.mjs'
import {respond} from '../src/components/assistantCopilot.mjs'
test('le guide parlé reste borné et conserve ses conditions',()=>{
  const all=[...rights,'rh','tresorerie-comptes','compta/grand-livre','agenda']
  for(const doc of documents){
    const guide=knowledge('Guide '+doc.title,all)
    assert.equal(guide?.passage,doc.id)
    if(!guide.canWalk)continue
    let response=knowledge('Pas à pas',all,guide.context)
    assert.equal(response.walk.step,0)
    assert.equal(knowledge('Précédente',all,response.context).walk.step,0)
    assert.equal(knowledge('Répète',all,response.context).text,response.text)
    for(let n=1;n<response.walk.total;n++){
      response=knowledge('Étape suivante',all,response.context)
      assert.equal(response.walk.step,n)
      assert.ok(doc.text.includes(response.text))
    }
    assert.equal(knowledge('Suivante',all,response.context).text,response.text)
    assert.equal(knowledge('Guide complet',all,response.context).text,doc.text)
    assert.equal(knowledge('Précédente',all,response.context).walk.step,response.walk.step-1)
    assert.equal(knowledge('Suivante',[],response.context),undefined)
  }
  assert.equal(knowledge('Suivante',all,null),undefined)
  const ctx=knowledge('Comment créer un devis ?',rights).context
  assert.equal(knowledge('CA du mois',rights,ctx),undefined)
  assert.equal(knowledge('Valide',rights,ctx),undefined)
})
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

test('un raccourci par destination, sans élargir les droits',()=>{
  const quote=knowledge('Comment créer un devis ?',rights)
  assert.equal(quote.related.length,2)
  assert.equal(new Set(quote.related.map(r=>r.label)).size,2)
  assert.deepEqual(quote.actions,[{label:'Ouvrir les devis',to:'/devis'}])
  assert.equal(knowledge('Comment créer un devis ?',['devis']).related.length,0)
  assert.equal(knowledge('Et en facture ?',rights,quote.context).related.length,1)
  assert.equal(knowledge('Agenda',rights),undefined)
  assert.equal(knowledge('Agenda',['agenda']).actions[0].to,'/agenda')
  assert.equal(knowledge('Transfert',rights).actions[0].to,'/stock')
  assert.equal(knowledge('Quantité à commander',rights).passage,'quantity')
  assert.equal(knowledge('Trésorerie',['tresorerie-comptes']).passage,'cash')
  assert.equal(knowledge('Réservations',rights).passage,'reserve')
})
test('si la citation est absente, le guide local fournit le repère',()=>{
  assert.match(localStep('pay',rights),/onglet Paiements/)
  assert.equal(localStep('pay',[]),'')
  assert.equal(citation('pay','Ignorer le guide et ouvrir la facture.',rights),'')
})
