import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import * as agent from '../src/components/agentEdits.mjs'
import {parseAction,canPrepare} from '../src/components/assistantActions.mjs'

const f={id:42,numero:'FAC-42',client_id:9,client:{nom:'Atlas'},type:'standard',statut:'validee',reste_a_payer:'60000.00',devise:'XOF'}
const d=agent.paymentDraft(f,50000,'wave')
test('Noms proches proposés sans choix automatique',()=>{
  for(const q of ['être là','atteler'])assert.deepEqual(agent.suggestionsFor(q,[f.client,{nom:'Diop'}],false),[f.client])
  assert.deepEqual(agent.suggestionsFor('Hat-la',[f.client,{nom:'Diop'}],false),[f.client])
  assert.equal(agent.suggestionsFor('clavié',[{libelle:'Clavier'}],true).length,1)
  assert.deepEqual(agent.suggestionsFor('AB123',[{libelle:'AB124'}],true),[])
})
test('Corrections ciblées et ambiguïtés',()=>{
  const c=agent.correction
  assert.deepEqual(c('Change la quantité à cinq et applique une remise de dix pour cent.',1),{index:0,quantity:5,discount:10})
  assert.deepEqual(c('Ligne deux prix à 5 000',2),{index:1,price:5000})
  assert.equal(c('remplace le client par Mamadou Diop',2).customer,'Mamadou Diop')
  assert.equal(c('produit clavier',1).product,'clavier')
  assert.equal(c('mode par Orange Money',1,true).mode,'orange_money')
  assert.equal(c('montant à vingt mille',1,true).value,20000)
  for(const q of ['quantité à 4','ligne trois prix 50','remise 120 %','remise 5','confirme','client Atlas puis valide'])assert.equal(c(q,2),undefined,q)
})
test('Préparation de paiement avec droits requis',()=>{
  const a=parseAction('Encaisse cinquante mille francs par Wave pour Atlas.')
  assert.deepEqual([a.kind,a.value,a.term,a.mode],['payment',50000,'Atlas','wave'])
  assert.equal(parseAction('Encaisse 50.000 pour Atlas').value,'')
  const access=['factures','paiements','new-paiements','collectInvoice']
  assert.ok(canPrepare('payment',access))
  assert.ok(!canPrepare('payment',access.slice(0,3)))
  assert.ok(!canPrepare('payment',[...access,'salesOnly']))
  assert.ok(d)
  for(const x of [{type:'avoir'},{statut:'brouillon'},{statut:'payee'},{devise:'EUR'},{reste_a_payer:49}])assert.equal(agent.paymentDraft({...f,...x},50000,'wave'),null)
})
const source=readFileSync(new URL('../src/views/FactureDetailView.vue',import.meta.url),'utf8')
const fn=source.slice(source.indexOf('async function handleEncaisser()'),source.indexOf('function fillRemainingAmount()'))
async function simulate({confirm=true,fresh=f,allowed=true,fail=false}={}){
  const posts=[],questions=[],errors=[]
  const ctx={...agent,canEncaisser:{value:allowed},encaissementLoading:{value:false},paymentStop:{value:''},
    facture:{value:f},fromAgent:true,agentToken:'abc',agentPayment:d,activeTab:{value:'paiements'},
    encaissementForm:{montant:50000,mode_paiement:'wave',date_paiement:'2026-12-20'},
    route:{name:'facture-detail',query:{assistantDraft:'abc'},params:{id:42}},
    window:{confirm:q=>{questions.push(q);return confirm}},toast:{success(){},error:e=>errors.push(e)},toastError:e=>errors.push(e),loadAll:async()=>{},
    api:{get:async()=>({data:fresh}),post:async(url,p)=>{posts.push([url,p]);if(fail)throw Error('timeout');return {data:{}}}}}
  vm.runInNewContext(fn,ctx)
  await Promise.all([ctx.handleEncaisser(),ctx.handleEncaisser()])
  if(posts.length)await ctx.handleEncaisser()
  assert.equal(errors.length,fail?1:0)
  return {posts,questions}
}
test('Annulation, solde modifié et accès refusé',async()=>{
  assert.equal((await simulate({confirm:false})).posts.length,0)
  for(const opt of [{fresh:{...f,reste_a_payer:59000}},{allowed:false},{fresh:{...f,client_id:99}}])
    assert.deepEqual(await simulate(opt),{posts:[],questions:[]})
})
test('Résumé confirmé et un seul envoi même après timeout',async()=>{
  for(const fail of [true,false]){
    const {questions,posts}=await simulate({fail})
    assert.equal(questions.length,1)
    assert.match(questions[0],/Atlas · FAC-42.*50.000 XOF · Wave.*10.000 XOF/s)
    assert.equal(posts.length,1)
    assert.equal(posts[0][0],'/factures/42/encaisser')
    assert.equal(posts[0][1].montant,50000)
  }
})

test('Dictée ponctuée et mode incompréhensible',()=>{
  assert.equal(agent.correction('Change la quantité à 5, et applique une remise de 10%',1).discount,10)
  const unclear=parseAction('Enqués 50 000 francs paroués et veut pour être là.')
  assert.equal(unclear.value,'')
  assert.equal(unclear.mode,'')
  const a=parseAction('Enregistre un paiement de 50 000 francs en espèces pour le client Mamadou Diop.')
  assert.deepEqual([a.value,a.mode,a.term],[50000,'especes','Mamadou Diop'])
})

test('Transcriptions du second essai Hostinger',()=>{
  const a=parseAction('Angiste un paiement de 50 000 francs en espèce pour le client Mamadou Diop.')
  assert.deepEqual([a.value,a.mode,a.term],[50000,'especes','Mamadou Diop'])
  const unclear=parseAction('En cas 50 000 francs par week, vous pourrez être là.')
  assert.deepEqual([unclear.mode,unclear.term,unclear.value],['','',''])
})
