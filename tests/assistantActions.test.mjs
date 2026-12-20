import test from 'node:test'
import assert from 'node:assert/strict'
import {parseAction,canPrepare,transferPayload,labels} from '../src/components/assistantActions.mjs'

test('chaque raccourci ouvre la préparation attendue',()=>{
  for(const [kind,label] of Object.entries(labels)) assert.equal(parseAction(label).kind,kind)
})
test('client, coordonnées et ville sans transfert de champs libres',()=>{
  const m=parseAction('Crée un nouveau client Atelier Test, ville Dakar, téléphone 77 123 45 67, email test@example.invalid')
  assert.deepEqual(transferPayload({...m,id:5}),{nom:'Atelier Test',ville:'Dakar',telephone:'77 123 45 67',email:'test@example.invalid'})
})
test('devis avec quantité, catalogue et client explicite',()=>{
  const m=parseAction('Fais un devis pour 5 Lenovo pour le client Atlas')
  assert.deepEqual(m,{kind:'quote',quantity:5,product:'Lenovo',customer:'Atlas'})
  assert.equal(transferPayload(m,null,{id:5}),null)
  assert.equal(transferPayload(m,{id:4},null),null)
  assert.equal(transferPayload({...m,quantity:-1},{id:4},{id:5}),null)
  assert.equal(transferPayload(m,{id:4},{id:5}).quantity,5)
  assert.equal(parseAction('Fais un devis pour 3M adhésif').product,'3M adhésif')
  assert.equal(parseAction('Prépare un devis pour 2,5 kg de riz').quantity,2.5)
})
test('rendez-vous demain en heure locale, sans enregistrement',()=>{
  const m=parseAction('Planifie un rendez-vous avec Atlas demain à 10h30',null,new Date(2026,11,31,23,30))
  assert.equal(m.customer,'Atlas')
  assert.equal(m.date_action,'2027-01-01T10:30')
  assert.equal(m.type_action,'visite')
  assert.equal(transferPayload(m,null),null)
  assert.equal(transferPayload(m,{id:12}).client_id,12)
  assert.equal(parseAction('Planifie une relance demain à 9h').type_action,'relance')
})
test('la relance contextuelle reste gérée par le solde du client',()=>{
  const context={clients:[{id:1,name:'Atlas'}]}
  assert.equal(parseAction('Prépare-lui une relance',context),null)
  assert.equal(parseAction('Prépare un devis pour 4 stylos',context).customer,'Atlas')
  assert.equal(parseAction('Rédige une relance de facture FA-109').reference,'FA-109')
  for(const q of ['Quels devis relancer ?','Envoie le devis','Supprime ce client','Quel est mon meilleur client ?']) assert.equal(parseAction(q),null)
})
test('les droits de lecture seuls ne permettent aucune création',()=>{
  for(const k of ['client','task','quote']) assert.equal(canPrepare(k,['clients','devis','produits','prospection']),false)
  assert.equal(canPrepare('reminder',['salesOnly','factures']),false)
  assert.ok(canPrepare('quote',['createQuote','produits']))
})
