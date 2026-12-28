import test from 'node:test'
import assert from 'node:assert/strict'
import { localAnswer } from '../src/components/assistantLanguage.mjs'
import { corrections, followUp, targets } from '../src/components/assistantMemory.mjs'
import { respond } from '../src/components/assistantCopilot.mjs'

const rights=['factures','dashboard','stock','devis']
const fail=()=>assert.fail('Lecture non prévue')
const get=url=>({
  '/dashboard':{kpi:{ca_mois:480,ca_boutique_mois:80,ca_boutique_annee:920,ca_annee:2200}},
  '/factures/stats':{encours_total:169},
  '/factures':{data:[],total:0},
  '/stocks/alerts':{data:[],resume:{rupture:0}},
  '/stocks/reapprovisionnement':{data:[]},
  '/stocks/summary':{kpis:{valeur_stock:550}},
  '/devis/stats':{},
})[url]

test('Wolof et alternance avec le français',async()=>{
  for(const [expected,phrases] of [
    [/480 FCFA/,['Ñaata lañu jaay weer wii ?','Gnata lagnu diaye ce mois-ci ?','Naka njaay mi ?','Wax ma, naka ventes yi ?']],
    [/80 FCFA/,['Ñata lañu jaay ci butik bi weer wii ?','Ñaata lañu jaay en boutique ce mois ?']],
    [/169 FCFA/,['Kan moo feyul ?','Kan moo fayagul ?','Qui me doit du xalis ?','Salam malekoum, kan moo des a fey rekk ?']],
    [/rupture/,['Lan moo jeex ?','Lan moo diekh ci stock bi ?','Quels produits sont jeex ?']],
    [/commander/,['Lan lañu war a jënd ?','On doit jënd quoi ?','Lan lagnu war a diend ?']],
  ]){
    for(const q of phrases)assert.match((await localAnswer(q,rights,get))?.text||'',expected,q)
  }
  assert.match((await localAnswer('Ñaata lañu jaay tey ?',rights,fail)).text,/filtres/)
  assert.equal(await localAnswer('Ñaata lañu jaay pour Fatou ?',rights,fail),undefined)
})
test('Pas de contournement des droits même avec un mélange de langues',async()=>{
  const r=await localAnswer('Kan moo feyul et lan moo jeex ?',[],fail)
  assert.match(r.text,/accès/)
  assert.equal(r.topics.length,0)
})
test('Correction exacte, réversible, isolée et limitée à vingt formulations',()=>{
  const a=corrections(),b=corrections(),target='Factures impayées'
  assert.ok(a.remember('Xaalis bi ?',target,rights))
  assert.equal(a.recall('xaalis bi',rights),target)
  assert.equal(a.recall('xaalis bi demain',rights),'')
  assert.equal(b.recall('xaalis bi',rights),'')
  assert.equal(a.recall('xaalis bi',['salesOnly','factures']),'')
  assert.equal(a.remember('FA-123',target,rights),false)
  assert.equal(a.remember('CA','Supprimer une facture',rights),false)
  assert.equal(a.remember('CA',target,[]),false)
  a.forget('Xaalis bi')
  assert.equal(a.recall('Xaalis bi',rights),'')
  for(const x of 'abcdefghijklmnopqrstu')a.remember('test '+x,target,rights)
  assert.equal(a.recall('test a',rights),'')
  assert.equal(a.recall('test u',rights),target)
  a.clear()
  assert.equal(a.recall('test u',rights),'')
})
test('Chaque correction déclenche une nouvelle lecture locale',async()=>{
  for(const target of targets(rights)){
    const a=await respond(target,rights,get,null)
    assert.ok(a.text && !a.review && !a.draft,target)
  }
  const a=corrections()
  a.remember('La boutique','CA boutique du mois',rights)
  for(const n of [13,28]){
    const r=await respond(a.recall('La boutique',rights),rights,()=>({kpi:{ca_boutique_mois:n}}),null)
    assert.ok(r.text.includes(n+' FCFA'))
  }
})
test('Retour au CA après changement de sujet, contexte multiple et oubli',async()=>{
  const entry=await localAnswer('CA boutique cette année et lan moo jeex ?',rights,get)
  assert.equal(entry.context.kind,'stock')
  assert.equal(followUp('Et weer wii ?',[entry]),'CA boutique ce mois')
  assert.equal(followUp('Et la facturation ?',[entry]),'CA facturation cette annee')
  assert.equal(followUp('Et la facturation ?',[]),undefined)
  assert.equal(followUp('Et la facturation ?',[entry,...Array(20).fill({})]),undefined)
  assert.equal(followUp('Et celles en retard ?',[{context:{kind:'invoices'}},{context:{kind:'client'}}]),undefined)
  const r=await respond(followUp('Et weer wii ?',[entry]),[],fail,null)
  assert.match(r.text,/accès/)
})
