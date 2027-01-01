import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import * as vue from 'vue'
import * as batches from '../src/components/assistantBatches.mjs'
import * as actions from '../src/components/assistantActions.mjs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
const access=['clients','produits','factures','new-factures','createOrder','caisse','sellPOS','depenses','createExpense','createQuote']
const client={id:3,name:'Mamadou Diop',code:'CL3'}
const item={id:2,name:'Riz',price:7500,vat:18,quantity:3,count:2,chosen:true}
const draft=batches.buildOrder({client},[item])
const series='Vends deux claviers par Wave puis note une dépense de cinq mille francs pour le transport en espèces.'
test('Commande habituelle et séries vocales, sans héritage de client',()=>{
  assert.equal(batches.habitIntent('Prépare la commande habituelle de Mamadou Diop.').term,client.name)
  assert.equal(batches.habitIntent('Quelles sont les habitudes d’achat de Doudou ?').term,'Doudou')
  const {steps}=batches.planOperations(series,access)
  assert.deepEqual(steps.map(s=>s.model.kind),['sale','expense'])
  assert.equal(steps[1].model.value,5000)
  assert.equal(steps[0].model.mode,'wave')
  const plan=batches.planOperations('Commande habituelle de Baye, puis prépare une facture pour Awa avec deux claviers et prépare un devis pour Atlas avec un écran',access)
  assert.deepEqual(plan.steps.map(s=>s.model.kind),['habits','invoice','quote'])
  assert.equal(plan.steps[1].model.customer,'Awa')
  assert.equal(plan.steps[2].model.customer,'Atlas')
  assert.equal(batches.planOperations('Prépare un devis avec vingt et un stylos et deux sacs',access),null)
})
test('Série refusée en bloc en cas de doute, de confirmation dictée ou de droits insuffisants',()=>{
  for(const q of [series+' puis confirme',series+' puis fais autre chose',Array(6).fill('Vends deux sacs').join(' puis ')])
    assert.ok(batches.planOperations(q,access).error)
  assert.ok(batches.planOperations(series,['sellPOS','caisse']).error)
  assert.ok(!actions.canPrepare('order',['clients','factures','produits']))
})
test('Commande modifiable et transfert unique lié au formulaire',()=>{
  assert.equal(batches.buildOrder({client},[{...item,quantity:-2}]),null)
  assert.equal(batches.buildOrder({client},[{...item,chosen:false}]),null)
  assert.equal(draft.lines[0].prix,'7500')
  let transfer
  const ctx={...actions,crypto,watch(){},provide:(_,t)=>transfer=t}
  vm.runInNewContext(read('components/assistantTransfer.js').split('export function useAssistantTransfer')[0].replace(/^import .*$/gm,'').replace('export function','function'),ctx)
  ctx.provideAssistantTransfer({},vue.ref(access))
  const route=transfer.prepare('order',draft)
  assert.ok(!JSON.stringify(route).includes(client.name))
  assert.equal(transfer.take('order',{...route,params:{module:'sav',id:'nouveau'}}),null)
  assert.equal(transfer.take('order',route),draft)
  assert.equal(transfer.take('order',route),null)
})
test('Un changement de client invalide la suggestion précédente',async()=>{
  const events=[],pending={}
  const ctx={...vue,...actions,...batches,defineExpose(){},defineProps:()=>({access,initial:{term:'Mamadou'}}),defineEmits:()=>((...args)=>events.push(args)),onMounted(){},
    api:{post:(_,params)=>new Promise(resolve=>pending[params.client_id]=resolve)}}
  const script=read('components/PurchaseHabits.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
  vm.runInNewContext(script+';this.state={selected,items,history}',ctx)
  ctx.state.selected.value={id:1}
  const old=ctx.analyse()
  ctx.state.selected.value=client
  const latest=ctx.analyse()
  pending[3]({data:{client,items:[item]}})
  await latest
  pending[1]({data:{client:{id:1},items:[]}})
  await old
  assert.equal(events.length,0)
  ctx.state.items.value[0].quantity=7
  ctx.open()
  assert.equal(events[0][2].client.id,3)
  assert.equal(events[0][2].lines[0].quantite,'7')
})
test('Formulaire de commande, annulation et double clic',async()=>{
  const source=read('views/BusinessModuleView.vue')
  const r=vue.ref
  const calls=[],questions=[]
  const ctx={...vue,orderDraft:draft,assistedOrder:true,activePage:r(true),orderSent:r(false),editable:r(true),saving:r(false),
    portalDraft:r(''),renewalDirty:r(false),shipmentDirty:r(false),key:r('commandes_clients'),error:r(''),success:r(''),
    clean:r(''),record:r(null),requestId:r('abc'),relationAvailable:()=>true,visibleFields:r([]),definition:r({}),listTarget(){},returnAfterCreation(){},
    form:r({client_id:client.id,titre:'Riz',statut:'brouillon',devise:'XOF',lines:draft.lines}),businessPayload:(_,form)=>form,
    window:{confirm:q=>{questions.push(q);return questions.length>1}},api:{post:async url=>calls.push(url)},explain:e=>{throw e}}
  vm.runInNewContext(batches.confirmOrder.toString()+'\n'+source.slice(source.indexOf('async function save()'),source.indexOf('async function archive()')),ctx)
  await ctx.save()
  assert.equal(calls.length,0)
  assert.match(questions[0],/Mamadou Diop.*3 × Riz.*7500/s)
  await Promise.all([ctx.save(),ctx.save()])
  await ctx.save()
  assert.deepEqual(calls,['/metier/commandes_clients'])
})
test('Ouvrir une opération laisse les autres en attente sans écrire',async()=>{
  const s=read('components/SaytuAssistant.vue')
  const ctx={...vue,...actions,...batches,props:{access},focusSection(){},stopVoice(){},busy:vue.ref(false),notice:vue.ref(''),context:vue.ref(null),input:vue.ref(''),panel:vue.ref(null),
    transfer:{prepare:()=>({name:'caisse'})},router:{push:async()=>null,currentRoute:vue.ref({name:'caisse'})}}
  vm.runInNewContext(s.slice(s.indexOf('const action=ref(null)'),s.indexOf('const review = ref(false)'))+';this.view={action,pendingSteps}',ctx)
  ctx.view.pendingSteps.value=batches.planOperations(series,access).steps
  ctx.startStep(0)
  assert.equal(ctx.view.action.value.kind,'sale')
  await ctx.applyAction('sale',{})
  assert.equal(ctx.view.action.value.kind,'batch')
  assert.equal(ctx.view.pendingSteps.value.length,1)
  ctx.discardStep(0)
  assert.equal(ctx.view.action.value,null)
})

test('Une transcription imprécise ne détermine ni quantité ni mode',()=>{
  const {steps}=batches.planOperations('Vendu clavier par oeuvre puits, note une dépense de 5000 francs pour le transport en espèce.',access)
  assert.deepEqual(steps.map(({model})=>[model.kind,model.value,model.mode]),[['sale','',''],['expense',5000,'especes']])
})

test('Hostinger avec pause, le mode douteux reste à compléter',()=>{
  const {steps}=batches.planOperations('Vente en case de deux claviers en espèces. Ensuite, note une dépense de 5000 francs pour le transport par orange mené.',access)
  assert.deepEqual(steps.map(({model})=>[model.kind,model.value,model.term,model.mode]),[['sale',2,'claviers','especes'],['expense',5000,'transport','']])
  const retry=batches.planOperations('Van de clavier par wave, puis, note une dépense de 5000 francs pour le transport en espèce.',access)
  assert.equal(retry.steps[0].model.value,'')
})
