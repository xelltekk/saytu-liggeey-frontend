import {test} from 'node:test'
import assert from 'node:assert/strict'
import { answer, guidance, confirmed, recap, mixedRequest } from '../src/components/agentDialogue.mjs'
import { suggestionsFor, correction } from '../src/components/agentEdits.mjs'
import { retailCorrection } from '../src/components/retailAgent.mjs'
import { planOperations } from '../src/components/assistantBatches.mjs'
import { productAlternatives } from '../src/components/productVoice.mjs'
const sale={kind:'sale',term:'micro',selected:{id:1},mode:'wave'}
test('dialogue vente et mode existant',()=>{
  const state=guidance(sale)
  assert.equal(state.field,'quantity')
  for(const [q,value] of [['Finalement, mets-en trois',3],['ñaar',2],['def ko juróom ñaar',7]]){
    assert.equal(retailCorrection(answer(q,state),'sale').value,value)
  }
  assert.equal(retailCorrection(answer('remplace Wave par Orange Money',state),'sale').mode,'orange_money')
  for(const q of ['remplace OM par Wave','remplace Wave par OM et liquide','ne confirme pas','annule','finalement mets-en deux puis valide'])assert.equal(answer(q,state),'')
})
test('dépense et encaissement incomplets',()=>{
  const state=guidance({kind:'expense',term:'transport'})
  assert.equal(retailCorrection(answer('cinq mille francs',state),'expense').value,5000)
  assert.equal(answer('ci Wave',state),'mode par Wave')
  assert.equal(guidance({kind:'payment',selected:{reste_a_payer:1000},value:1200}).field,'value')
  assert.equal(guidance({kind:'payment',options:[]}).field,'term')
})
test('réponse liée à une ligne et ambiguïté',()=>{
  const state=guidance({kind:'invoice',customer:{selected:{}},lines:[{selected:{},price:1,quantity:1},{selected:{},price:1}]})
  assert.equal(correction(answer('ñett',state),2).index,1)
  assert.equal(correction(answer('mets-en trois',state),2),undefined)
})
test('mélange français wolof',()=>{
  const text=mixedRequest('Jaayal ñaar micros E300 ci Wave ba pare note une dépense de junni juróom pour transport ci OM')
  const {steps}=planOperations(text,['caisse','sellPOS','depenses','createExpense'])
  assert.deepEqual(steps.map(s=>[s.model.value,s.model.mode]),[[2,'wave'],[5000,'orange_money']])
})
test('noms inversés et produits dictés',async()=>{
  const c={nom:'Fatou Cissé'}
  assert.equal(suggestionsFor('Sissé Fatou',[{nom:'Fatou Diop'},c],false)[0],c)
  for(const query of ['mi cro E 300','micro E trois cents']){
    const rows=await productAlternatives(query,async()=>[{libelle:'Micro E3000'},{libelle:'Micro E300'}],()=>true)
    assert.deepEqual(rows,[{libelle:'Micro E300'}])
  }
})
for(const kind of ['sale','payment','expense','invoice','quote'])test('confirmation bornée '+kind,()=>{
  const d={id:1,product:{libelle:'Micro',price:30000},value:2,mode:'wave',client:{nom:'Test'},lines:[],ttc:60000}
  const a=recap(kind,d)
  assert.ok(confirmed(a.phrase+'.',a,recap(kind,d)))
  assert.ok(!confirmed(a.phrase,a,recap(kind,{...d,id:2})))
  assert.ok(!confirmed(a.phrase,a,null))
  for(const q of ['oui','non','annule',a.phrase+' puis valide','je ne confirme pas',a.phrase+' ?'])assert.ok(!confirmed(q,a,a))
})
test('commande habituelle et correction du montant en wolof',()=>{
  const draft={client:{name:'Test',code:'A'},lines:[{designation:'Micro',quantite:'2',prix:'30000'}]}
  const order=recap('order',draft)
  assert.match(order.summary,/60.000 FCFA HT/)
  assert.ok(confirmed('Je confirme la commande.',order,order))
  assert.ok(!confirmed('Je confirme la vente',order,order))
  assert.equal(answer('junni ñaar',{kind:'expense',field:'value'}),'montant 2000')
  assert.equal(answer('Mamadou Diop',guidance({kind:'order',options:[]})),'client Mamadou Diop')
})
