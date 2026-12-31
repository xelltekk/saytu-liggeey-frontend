import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import * as vue from 'vue'
import * as products from '../src/components/productVoice.mjs'
import * as edits from '../src/components/agentEdits.mjs'
import * as retail from '../src/components/retailAgent.mjs'
import {parseAction,canPrepare,routes} from '../src/components/assistantActions.mjs'
import {suggestionsFor} from '../src/components/agentEdits.mjs'

const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
const ref=value=>({value})
const item={id:2,reference:'CL',libelle:'Clavier',type:'produit',gere_stock:1,stock_disponible:4,prix_vente_ht:7500}
test('Commandes de caisse, dépenses et variantes transcrites sur Hostinger',()=>{
  for(const [q,kind,term,value,mode] of [
    ['Vent en case de deux claviers par orange monnaie.','sale','claviers',2,'orange_money'],
    ['Angistre, une dépense de 5000 francs pour le transport par Weave.','expense','transport',5000,'wave'],
    ['Jaay ñaar claviers ci Wave','sale','claviers',2,'wave'],
    ['Vends trois souris par Free Money','sale','souris',3,'free_money'],
    ['Fay na vingt mille francs par Orange Money pour Aïssatou Ndiaye','payment','Aïssatou Ndiaye',20000,'orange_money'],
    ['Enregistre une dépense de 8000 francs pour internet par OM','expense','internet',8000,'orange_money']
  ]){
    const a=parseAction(q)
    assert.deepEqual([a.kind,a.term,a.value,a.mode],[kind,term,value,mode])
  }
  for(const q of ['Vends 2 claviers par week','Vends 2 claviers par Wave ou par OM','Fait 20 000 francs par orange, monnaie pourraient sa toon d iaille.'])assert.equal(parseAction(q).mode,'')
  assert.equal(parseAction('Dépense de 50.000 francs pour taxi par Wave').value,'')
  assert.equal(retail.retailCorrection('Quantité ñett','sale').value,3)
  assert.equal(retail.retailCorrection('Mode par orange monnaie','sale').mode,'orange_money')
  assert.equal(retail.retailCorrection('confirme','sale'),undefined)
})
test('Noms sénégalais, suggestions uniquement',()=>{
  for(const [q,nom] of [['Aissatou Njay','Aïssatou Ndiaye'],['Mamadou Jop','Mamadou Diop'],['Fatou Geye','Fatou Gueye'],['sa toon d iaille','Aïssatou Ndiaye']])
    assert.equal(suggestionsFor(q,[{nom},{nom:'Atlas'}],false)[0]?.nom,nom)
})
test('Droits et transfert de caisse à usage unique',()=>{
  assert.ok(!canPrepare('sale',['caisse']))
  assert.ok(!canPrepare('expense',['depenses']))
  let transfer
  const ctx={crypto,provide:(_,t)=>transfer=t,watch:()=>{},canPrepare,routes}
  vm.runInNewContext(read('components/assistantTransfer.js').split('export function useAssistantTransfer')[0].replace(/^import .*$/gm,'').replace('export function','function'),ctx)
  ctx.provideAssistantTransfer({},ref(['caisse','sellPOS','depenses','createExpense']))
  for(const k of ['sale','expense']){
    const route=transfer.prepare(k,{term:'secret'})
    assert.ok(!JSON.stringify(route).includes('secret'))
    assert.equal(transfer.take(k,{...route,query:{}}),null)
    assert.equal(transfer.take(k,route).term,'secret')
    assert.equal(transfer.take(k,route),null)
  }
})
const source=read('views/CaisseView.vue')
async function simulateSale({ok=true,stock=4,price=7500,id=10,fail=false,existing=false}={}){
  const posts=[],dialogs=[],errors=[]
  const ctx={...retail,session:ref({id:10}),agentSession:ref(null),cashierRouter:{currentRoute:ref({name:'caisse'})},
    proposedSale:ref({product:{...item,price:7500},value:2,mode:'wave'}),checkingSale:ref(false),
    panier:ref(existing?[{libelle:'Initial'}]:[]),activeCaisseTab:ref('vente'),totauxPanier:ref({ttc:15000}),
    saleLocked:ref(false),saving:ref(false),saleWarning:ref(''),posForm:{client_nom:'',client_telephone:'',document_type:'ticket'},
    encaissements:ref([{montant:0}]),totalEncaissements:ref(15000),modePaiementLabel:m=>m,
    creerEncaissement:(montant,mode_paiement)=>({montant,mode_paiement}),
    ajouterAuPanier:p=>ctx.panier.value.push({produit_id:p.id,libelle:p.libelle,reference:p.reference,prix_ht:7500,prix_ttc:7500}),
    toast:{success(){},error:e=>errors.push(e)},hardwareConfig:{},afficherTicket(){},viderPanier(){ctx.panier.value=[]},
    reinitialiserEncaissements(){},loadCaisse:async()=>{},window:{confirm:s=>{dialogs.push(s);return ok}},
    api:{get:async url=>({data:url==='/caisse/active'?{session:{id,reference:'POS'}}:
      [ctx.agentSession.value?{...item,stock_disponible:stock,prix_vente_ht:price}:item]}),
      post:async(url,data)=>{posts.push([url,data]);if(fail)throw Error('timeout');return {data:{ticket:{numero:'T'}}}}}}
  vm.runInNewContext(source.slice(source.indexOf('async function checkSaleItem'),source.indexOf('function afficherTicket(')),ctx)
  await ctx.applySale()
  assert.equal(posts.length,0)
  if(!existing){
    assert.equal(ctx.agentSession.value,10)
    await Promise.all([ctx.encaisserVente(),ctx.encaisserVente()])
    if(posts.length)await ctx.encaisserVente()
  }
  return {dialogs,posts,errors,ctx}
}
test('Panier préservé, contrôle du prix, du stock et de la session',async()=>{
  assert.equal((await simulateSale({existing:true})).ctx.panier.value[0].libelle,'Initial')
  for(const opt of [{stock:1},{id:12},{price:8000}]){
    const r=await simulateSale(opt)
    assert.equal(r.posts.length+r.dialogs.length,0)
  }
  assert.equal((await simulateSale({ok:false})).posts.length,0)
})
test('Confirmation de vente unique même avec interruption',async()=>{
  for(const fail of [true,false]){
    const r=await simulateSale({fail})
    assert.equal(r.errors.length,fail?1:0)
    assert.match(r.dialogs[0],/2 × Clavier.*15.000 FCFA.*wave/s)
    assert.equal(r.posts.length,1)
    assert.equal(r.posts[0][0],'/caisse/vente')
    assert.equal(r.posts[0][1].lignes[0].quantite,2)
  }
})
const expense=read('components/DepenseForm.vue')
test('Dépense annulée, en attente, validée et coupure réseau',async()=>{
  for(const scenario of ['cancel','pending','validate','timeout']){
    const posts=[],dialogs=[]
    const ctx={...retail,FormData,assisted:true,draft:{},saving:ref(false),stopReason:ref(''),ready:ref(true),
      form:{montant:5000,libelle:'Taxi',date_depense:'2026-12-30',mode_paiement:'wave',categorie:'transport',valider_directement:true},
      auth:{user:{}},isEdit:ref(false),categories:ref({transport:'Transport'}),comptesTresorerie:ref([]),sessionsOuvertes:ref([]),
      canValidate:ref(scenario==='validate'),errors:{},notifications:{fetchBadges(){}},emit(){},toast:{success(){},error(){}},
      api:{post:async(url,p)=>{posts.push([url,p]);if(scenario==='timeout')throw Error();return {data:{}}}},
      window:{confirm:s=>{dialogs.push(s);return scenario!=='cancel'}}}
    vm.runInNewContext(expense.slice(expense.indexOf('async function saveDepense'),expense.indexOf('async function decideDepense')),ctx)
    await Promise.all([ctx.saveDepense(),ctx.saveDepense()])
    if(posts.length)await ctx.saveDepense()
    assert.match(dialogs[0],/Taxi · Transport.*5.000 FCFA · Wave/s)
    assert.equal(posts.length,scenario==='cancel'?0:1)
    if(posts.length){
      assert.equal(posts[0][0],'/depenses')
      assert.equal(posts[0][1].get('statut'),scenario==='validate'?'validee':null)
    }
  }
})

test('Simulation Vue de la dictée à la sélection explicite',async()=>{
  for(const q of ['Jaay ñaar claviers ci Wave','Dépense de cinq mille francs pour le transport par OM']){
    const initial=parseAction(q),events=[]
    let mount
    const ctx={...vue,...retail,...edits,...products,canPrepare,onMounted:fn=>mount=fn,defineExpose(){},
      defineProps:()=>({initial,access:['caisse','sellPOS','depenses','createExpense']}),
      defineEmits:()=>((...args)=>events.push(args)),api:{get:async()=>({data:[item]})}}
    const script=read('components/AgentRetail.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
    vm.runInNewContext(script+';this.selection={product,options}',ctx)
    await mount()
    if(initial.kind==='sale'){
      ctx.open()
      assert.equal(events.length,0)
      ctx.selection.product.value=ctx.selection.options.value[0]
      assert.ok(ctx.correct('quantité ñett'))
    }else assert.ok(ctx.correct('montant à 6000'))
    assert.ok(ctx.correct('mode par Free Money'))
    assert.equal(ctx.correct('confirme'),false)
    ctx.open()
    assert.equal(events.length,1)
    assert.equal(events[0][2].value,initial.kind==='sale'?3:6000)
    assert.equal(events[0][2].mode,'free_money')
  }
})
