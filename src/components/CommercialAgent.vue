<template>
  <form class="space-y-3 rounded-2xl bg-white p-4 text-sm" @submit.prevent="submit">
    <h3 class="font-bold">SAYTU AI Agent · {{ kind==='invoice'?'Facture':'Devis' }}</h3>
    <p class="rounded-lg bg-slate-50 p-2 text-xs break-words">{{ initial.transcript }}</p>
    <button type="button" class="text-xs font-semibold text-indigo-700" :disabled="busy" @click="$emit('edit')">Reprendre la dictée d’origine</button>
    <p class="text-xs">Vérifiez le client, les quantités et les prix hors taxes. Aucun enregistrement à cette étape.</p>
    <p v-if="initial.overflow" role="alert" class="text-amber-800">Plus de dix lignes détectées. Annulez et reformulez en plusieurs demandes.</p>
    <template v-for="(row,i) in [customer,...lines]" :key="row.key">
      <section class="space-y-2 border-t pt-3">
        <div class="flex items-center justify-between">
          <strong>{{ i?'Article '+i:'Client' }}</strong>
          <button v-if="i && lines.length>1" type="button" class="text-red-700" @click="lines.splice(i-1,1)">Retirer</button>
        </div>
        <div class="flex gap-2">
          <input v-model="row.term" :aria-label="i?'Produit '+i:'Client'" type="search" required placeholder="Nom ou référence"
            @input="reset(row)" @keydown.enter.prevent="search(row)">
          <button type="button" class="text-indigo-700 font-semibold" :disabled="row.loading || !row.term.trim()" @click="search(row)">Chercher</button>
        </div>
        <VoiceAlias :kind="i?'product':'client'" :record="row.selected" :term="row.searched" :previous="row.previous"
          :busy="busy || row.loading" @use="useAlias(row,$event)" />
        <select v-if="row.options.length" v-model="row.selected" :aria-label="i?'Choisir le produit '+i:'Choisir le client'" required @change="select(row)">
          <option :value="null">Choisir parmi les résultats</option>
          <option v-for="opt in row.options" :key="opt.id" :value="opt">{{ opt.nom || opt.libelle }} · {{ opt.code || opt.reference || ('#'+opt.id) }}</option>
        </select>
        <p v-if="row.loading || row.message" class="text-xs text-amber-800" role="status">{{ row.loading?'Recherche…':row.message }}</p>
        <template v-if="i">
          <div class="grid grid-cols-2 gap-2">
            <label>Quantité<input v-model.number="row.quantity" required type="number" min="0.001" step="0.001"></label>
            <label>Prix unitaire HT<input v-model.number="row.price" @input="row.custom=true" required type="number" min="0" step="0.01"></label>
          </div>
          <p v-if="row.selected" class="text-xs">Catalogue HT · {{ money(row.selected.prix_vente_ht) }} · TVA {{ row.selected.taux_tva ?? 18 }} %</p>
          <p v-if="row.available!=null" class="text-xs" :class="row.available<row.quantity?'text-red-700':'text-teal-800'">
            Disponible hors réservations · {{ row.available }} {{ row.selected?.unite }}
            <strong v-if="row.quantity>row.available"> · Stock insuffisant</strong>
          </p>
        </template>
      </section>
    </template>
    <button type="button" class="font-semibold text-indigo-700" :disabled="lines.length>=10" @click="lines.push(makeRow())">+ Ajouter un article</button>
    <label>Remise sur chaque ligne (%)<input v-model.number="discount" required type="number" min="0" max="100" step="0.01"></label>
    <p v-if="duplicate" role="alert" class="text-red-700">Produit en double. Regroupez les quantités sur une seule ligne.</p>
    <div v-if="payload" class="rounded-xl bg-teal-50 p-3 text-teal-950">
      <p>HT après remise · {{ money(payload.ht) }}</p><p>TVA · {{ money(payload.tax) }}</p>
      <strong>Total TTC estimé · {{ money(payload.ttc) }}</strong>
    </div>
    <p class="text-xs">Le stock est indicatif, tous entrepôts confondus. Aucun article n’est réservé. Une confirmation sera demandée avant l’enregistrement.</p>
    <div class="flex flex-wrap items-center gap-3">
      <button type="button" class="rounded-xl bg-indigo-700 px-3 py-2 text-white disabled:opacity-50" :disabled="busy || !payload" @click="submit">Vérifier dans le formulaire</button>
      <button type="button" :disabled="busy" @click="$emit('cancel')">Annuler</button>
    </div>
  </form>
</template>
<script setup>
import { computed, reactive, ref, onMounted } from 'vue'
import VoiceAlias from './VoiceAlias.vue'
import { aliasOptions } from './voiceMemory.mjs'
import api from '@/services/api'
import { correction, suggestionsFor } from './agentEdits.mjs'
import { compatibleModels, productAlternatives } from './productVoice.mjs'
import { commercialPayload, stockCount, exactRecord } from './commercialAgent.mjs'
import { canPrepare } from './assistantActions.mjs'

const props=defineProps({initial:Object,access:Array,busy:Boolean})
const emit=defineEmits(['apply','cancel','edit'])
const kind=props.initial.kind
let key=0
function makeRow(line={}){
  return {key:key++,term:line.product||'',quantity:line.quantity??'',price:line.price??'',custom:line.price!=null,
    previous:'',searched:'',selected:null,options:[],message:'',available:null,loading:false,version:0}
}
const customer=reactive(makeRow({product:props.initial.customer}))
const lines=ref(props.initial.lines.map(makeRow))
const discount=ref(props.initial.discount)
const duplicate=computed(()=>{
  const ids=lines.value.filter(l=>l.selected).map(l=>String(l.selected.id))
  return new Set(ids).size!==ids.length
})
const payload=computed(()=>!props.initial.overflow && canPrepare(kind,props.access) &&
  commercialPayload(kind,customer.selected,lines.value,discount.value))
const money=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2})+' FCFA'
function reset(row){
  if(row.searched)row.previous=row.searched
  row.searched=''
  row.version++
  row.selected=null
  row.options=[]
  row.message=''
  row.available=null
  row.loading=false
  if(!row.custom)row.price=''
}
async function search(row){
  const term=row.term.trim()
  if(!term || row.loading || !canPrepare(kind,props.access))return
  reset(row)
  row.searched=term
  const version=row.version
  row.loading=true
  const product=row.key!==customer.key
  try{
    const load=async search=>(await api.get(product?'/produits':'/clients',{params:{search,per_page:20,...(product?{actifs_seulement:1}:{})}})).data
    let result=await load(term)
    if(row.version!==version)return
    if(product){
      result.data=result.data.filter(record=>compatibleModels(term,record))
      if(!result.data.length){
        const options=await productAlternatives(term,async q=>(await load(q)).data,()=>row.version===version)
        if(row.version!==version)return
        if(options.length){
          row.options=options
          row.message='Articles proches. Vérifiez le modèle et choisissez la référence.'
          return
        }
      }
    }
    if(row.version!==version)return
    if(!product && Number(result.total)===0 && term.length>=4 && term.length<=70 && !/\d/.test(term)){
      // Bounded fallback on already authorised records. Keep only display fields and never auto-select.
      const {data}=await api.get(product?'/produits':'/clients',{params:{per_page:80,...(product?{actifs_seulement:1}:{})}})
      if(row.version!==version)return
      const suggestions=suggestionsFor(term,data.data,product)
      if(suggestions.length){
        row.options=suggestions
        row.message='Noms proches. Choisissez une fiche ou cherchez par code.'
        return
      }
    }
    row.options=result.data
    row.loading=false
    if(!row.options.length)row.message='Aucun résultat. Précisez le nom ou la référence.'
    else {
      row.selected=exactRecord(term,result,product)
      if(row.selected)await select(row)
      else row.message='Vérifiez le nom et choisissez la bonne fiche, ou précisez la recherche.'
    }
  }catch{if(row.version===version)row.message='Recherche indisponible. Réessayez.'}
  finally{if(row.version===version)row.loading=false}
}
async function useAlias(row,entry){
  if(props.busy || row.loading || !canPrepare(kind,props.access))return
  const product=row.key!==customer.key
  const version=++row.version
  row.loading=true
  row.message=''
  row.selected=null
  row.options=[]
  row.available=null
  try{
    const results=await aliasOptions(api,product?'product':'client',entry)
    if(version!==row.version)return
    if(!results.length){row.message='Fiche indisponible. Recherchez sa référence.';return}
    row.options=results
    row.selected=results[0]
    if(product){row.custom=false;row.price=''}
    await select(row)
  }catch{if(row.version===version)row.message='Vérification de la fiche impossible.'}
  finally{if(row.version===version)row.loading=false}
}
async function select(row){
  const version=++row.version
  row.message=''
  row.available=null
  row.loading=false
  const p=row.selected
  if(row.key===customer.key || !p)return
  if(!row.custom)row.price=p.prix_vente_ht==null?'':Number(p.prix_vente_ht)
  if(p.type==='service'||p.gere_stock===false){row.message='Stock non suivi pour cette fiche.';return}
  if(!props.access.includes('stock')){row.message='Stock non vérifié avec vos droits.';return}
  row.loading=true
  try{
    const {data}=await api.get('/stocks',{params:{produit_id:p.id,per_page:100}})
    if(row.version===version)row.available=stockCount(data,p.id)
  }catch{ /* Unknown stock stays distinct from zero. */ }
  finally{
    if(row.version===version){
      row.loading=false
      if(row.available==null)row.message='Disponibilité non vérifiée. Consultez le stock avant de poursuivre.'
    }
  }
}
function correct(text){
  const patch=correction(text,lines.value.length)
  if(!patch)return false
  const row=lines.value[patch.index]
  if(patch.customer || patch.product){
    const field=patch.customer?customer:row
    reset(field)
    field.term=patch.customer||patch.product
    if(patch.product){field.price='';field.custom=false}
    search(field)
  }
  if(patch.quantity!=null)row.quantity=patch.quantity
  if(patch.price!=null){row.price=patch.price;row.custom=true}
  if(patch.discount!=null)discount.value=patch.discount
  return true
}
function dialogue(){return {kind,customer,lines:lines.value,draft:payload.value}}
defineExpose({correct,dialogue})
onMounted(()=>[customer,...lines.value].forEach(search))
function submit(){
  if(!props.busy && payload.value)emit('apply',kind,payload.value)
}
</script>
<style scoped>
label{display:block;font-weight:600}
input,select{display:block;min-width:0;width:100%;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem;background:white;color:#0f172a}
button:disabled{opacity:.5}
</style>
