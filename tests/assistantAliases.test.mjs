import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import * as vue from 'vue'
import * as memory from '../src/components/voiceMemory.mjs'
import * as retail from '../src/components/retailAgent.mjs'
import * as edits from '../src/components/agentEdits.mjs'
import * as actions from '../src/components/assistantActions.mjs'
import * as commercial from '../src/components/commercialAgent.mjs'

function component(name,props,api,expose,confirm=()=>false){
  const code=readFileSync(new URL('../src/components/'+name+'.vue',import.meta.url),'utf8')
    .split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
  const ctx={...vue,...retail,...memory,...edits,...actions,...commercial,AbortController,api,
    defineProps:()=>props,defineEmits:()=>()=>{},defineExpose(){},onMounted(){},appConfirm:async message=>confirm(message)}
  vm.runInNewContext(code+';this.view={'+expose+'}',ctx)
  return ctx.view
}
const client={id:41,code:'C41',nom:'Mamadou Diop'}
const rice={id:32,reference:'RI32',libelle:'Riz',prix_vente_ht:600,type:'produit',gere_stock:false}
test('Expressions courtes, wolof, coordonnées et texte libre',()=>{
  for(const a of ['Baye','Ceeb bu sëcc','Ñaari','N’Diaye','Bissap 1L'])assert.ok(memory.validAlias(a))
  for(const a of ['','1','77 100 20 20','1234','a@b.com','<a>','https://example.com','a'.repeat(71)])assert.ok(!memory.validAlias(a))
})
test('Partage volontaire de la correction et aucun envoi de la dictée entière',async()=>{
  let confirm=false
  const calls=[]
  const props=vue.reactive({kind:'client',record:client,term:'Mamadou Diop',previous:'Doudou',transcript:'encaisse 50000'})
  const view=component('VoiceAlias',props,{post:async(url,data)=>{
    calls.push(JSON.parse(JSON.stringify(data)))
    return {data:{entries:[{target:41}]}}
  }},'begin,remember,alias,message',()=>confirm)
  view.begin()
  assert.equal(view.alias.value,'Doudou')
  await view.remember()
  assert.equal(calls.length,1)
  assert.equal(calls[0].operation,'lookup')
  confirm=true
  await Promise.all([view.remember(),view.remember()])
  assert.deepEqual(calls[1],{operation:'remember',kind:'client',alias:'Doudou',target_id:41,confirmed:true})
  assert.equal(calls.length,2)
  assert.match(view.message.value,/mémorisée/)
})
test('Une réponse tardive ne remplace pas la nouvelle recherche',async()=>{
  const props=vue.reactive({term:'Doudou',kind:'client'})
  const pending={}
  const view=component('VoiceAlias',props,{post:(_,data)=>new Promise(resolve=>pending[data.alias]=resolve)},'match')
  props.term='Baye'
  await vue.nextTick()
  pending.Baye({data:{entries:[{target:1}]}})
  pending.Doudou({data:{entries:[{target:2}]}})
  await new Promise(r=>setImmediate(r))
  assert.equal(view.match.value.target,1)
})
test('Seule la référence liée est proposée, au prix du catalogue',async()=>{
  const api={get:async url=>({data:url==='/caisse/produits'?[rice]:{data:url==='/clients'?[client]:[rice]}})}
  const access=['factures','new-factures','clients','produits']
  const view=component('CommercialAgent',{access,initial:{kind:'invoice',customer:'Baye',lines:[{product:'ceeb',quantity:3}],discount:0}},api,'customer,lines,useAlias')
  await view.useAlias(view.customer,{target:41,code:'C41'})
  assert.equal(view.customer.selected.id,41)
  const row=view.lines.value[0]
  await view.useAlias(row,{target:32,code:'RI32'})
  assert.equal(row.price,600)
  assert.equal(row.quantity,3)
  await view.useAlias(row,{target:999,code:'RI32'})
  assert.equal(row.selected,null)
  assert.equal((await memory.aliasOptions(api,'sale',{target:999})).length,0)
})
test('La caisse et les impayés exigent une fiche actuelle, jamais un paiement automatique',async()=>{
  const invoice={id:2,client_id:41,client,numero:'FAC2',type:'standard',statut:'validee',devise:'XOF',reste_a_payer:60000}
  const api={get:async url=>({data:url==='/caisse/produits'?[rice]:{data:[invoice,{...invoice,client_id:99},{...invoice,type:'avoir'}]}})}
  const sale=component('AgentRetail',{access:['sellPOS','caisse'],initial:{kind:'sale',term:'ceeb',value:2,mode:'wave'}},api,'useAlias,product,draft')
  await sale.useAlias({target:32,code:'RI32'})
  assert.equal(sale.draft.value.product.price,600)
  const pay=component('AgentPayment',{access:['factures','paiements','new-paiements','collectInvoice','clients'],initial:{term:'Doudou',value:1000,mode:'wave'}},api,'useAlias,options,selected,draft')
  await pay.useAlias({target:41})
  assert.equal(pay.options.value.length,1)
  assert.equal(pay.selected.value,null)
  assert.equal(pay.draft.value,null)
})
test('Retrait uniquement après confirmation explicite',async()=>{
  let confirm=false
  const row={id:5,alias:'Doudou',removable:true}
  const calls=[]
  const view=component('VoiceMemory',{access:['clients']},{post:async(_,data)=>{
    calls.push(data.operation)
    return {data:{entries:[row]}}
  }},'load,forget,rows',()=>confirm)
  await view.load('client')
  await view.forget(row)
  assert.equal(view.rows.value.length,1)
  confirm=true
  await view.forget(row)
  assert.equal(view.rows.value.length,0)
  assert.deepEqual(calls,['list','forget'])
})
