<template>
  <section class="space-y-3 rounded-2xl bg-white p-4 text-sm">
    <h3 class="font-bold">{{ sale?'Vente en caisse':'Dépense' }}</h3>
    <p class="rounded-lg bg-slate-50 p-2 text-xs">{{ initial.transcript }}</p>
    <p>{{ sale?'Choisissez un article. Vous pourrez compléter le panier en caisse.':'Vérifiez le motif et le montant. Vous choisirez la catégorie et le compte dans Dépenses.' }}</p>
    <label>{{ sale?'Produit ou référence':'Motif' }}
      <input v-model="term" maxlength="150" @input="reset" @keydown.enter.prevent="search">
    </label>
    <button v-if="sale" type="button" class="font-bold text-indigo-700" :disabled="loading || !term.trim()" @click="search">Chercher dans la caisse</button>
    <p v-if="message || loading" role="status" class="text-amber-800">{{ loading?'Recherche…':message }}</p>
    <VoiceAlias v-if="sale" kind="product" :record="product" :term="searched" :previous="previous"
      :busy="busy || loading" @use="useAlias" />
    <label v-if="sale && options.length">Article
      <select v-model="product">
        <option :value="null">Choisir une référence</option>
        <option v-for="p in options" :key="p.id" :value="p">{{ p.libelle }} · {{ p.reference || p.id }} · {{ Number(p.prix_vente_ht).toLocaleString('fr-FR') }} FCFA</option>
      </select>
    </label>
    <label>{{ sale?'Quantité entière':'Montant en FCFA' }}<input v-model.number="value" type="number" min="1" step="1"></label>
    <label>Mode de paiement
      <select v-model="mode"><option value="">Choisir le mode</option><option v-for="(label,key) in modes" :key="key" :value="key">{{ label }}</option></select>
    </label>
    <p v-if="product && !validItem(product,value)" class="text-amber-800">Vérifiez le stock, le prix et la quantité.</p>
    <p v-if="draft" class="rounded-lg bg-teal-50 p-2">{{ sale?product.libelle:term }} · {{ (sale?value*Number(product.prix_vente_ht):value).toLocaleString('fr-FR') }} FCFA · {{ modes[mode] }}</p>
    <p class="text-xs">Aucune écriture avant la confirmation finale. Aucun transfert d’argent.</p>
    <div class="flex gap-3">
      <button type="button" class="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50" :disabled="busy || !draft" @click="open">{{ sale?'Vérifier en caisse':'Vérifier dans Dépenses' }}</button>
      <button type="button" :disabled="busy" @click="$emit('cancel')">Annuler</button>
    </div>
  </section>
</template>
<script setup>
import { ref,computed,onMounted } from 'vue'
import VoiceAlias from './VoiceAlias.vue'
import { aliasOptions } from './voiceMemory.mjs'
import api from '@/services/api'
import { modes } from './agentEdits.mjs'
import { compatibleModels, productAlternatives } from './productVoice.mjs'
import { canPrepare } from './assistantActions.mjs'
import { retailCorrection,validItem } from './retailAgent.mjs'
const props=defineProps({initial:Object,access:Array,busy:Boolean})
const emit=defineEmits(['apply','cancel'])
const {kind}=props.initial
const sale=kind==='sale'
const term=ref(props.initial.term),value=ref(props.initial.value),mode=ref(props.initial.mode)
const options=ref([]),product=ref(null),message=ref(''),loading=ref(false)
const draft=computed(()=>{
  if(!canPrepare(kind,props.access)||!Object.hasOwn(modes,mode.value)||!term.value.trim()||
    !Number.isSafeInteger(value.value)||value.value<=0||term.value.length>150)return null
  if(sale&&!validItem(product.value,value.value))return null
  const p=product.value
  return {mode:mode.value,value:value.value,term:term.value.trim(),
    product:sale?{id:p.id,libelle:p.libelle,reference:p.reference,price:Number(p.prix_vente_ht)}:null}
})
const previous=ref(''),searched=ref('')
let version=0
function reset(){
  if(searched.value)previous.value=searched.value
  searched.value=''
  version++
  product.value=null
  options.value=[]
  message.value=''
  loading.value=false
}
async function search(){
  if(!sale||!canPrepare(kind,props.access)||!term.value.trim())return
  reset()
  searched.value=term.value.trim()
  const token=version
  loading.value=true
  const load=async search=>(await api.get('/caisse/produits',{params:{search}})).data
  try{
    const query=term.value.trim()
    let data=(await load(query)).filter(row=>compatibleModels(query,row))
    if(!data.length){
      data=await productAlternatives(query,load,()=>token===version)
      if(token===version && data.length)message.value='Articles proches. Vérifiez le modèle et choisissez la référence.'
    }
    if(token!==version)return
    options.value=data
    if(!data.length)message.value='Aucun article trouvé. Précisez le nom ou le code.'
  }catch{if(token===version)message.value='Catalogue indisponible.'}
  finally{if(token===version)loading.value=false}
}
async function useAlias(entry){
  if(props.busy || loading.value || !canPrepare(kind,props.access))return
  const token=++version
  loading.value=true
  options.value=[]
  product.value=null
  message.value=''
  try{
    const data=await aliasOptions(api,'sale',entry)
    if(token!==version)return
    options.value=data
    product.value=data[0]||null
    if(!product.value)message.value='Article indisponible. Vérifiez la référence.'
  }catch{if(token===version)message.value='Vérification impossible. Recherchez la référence.'}
  finally{if(token===version)loading.value=false}
}
function correct(text){
  const patch=retailCorrection(text,kind)
  if(!patch)return false
  if(patch.term){term.value=patch.term;reset();search()}
  if(patch.mode)mode.value=patch.mode
  if(patch.value)value.value=patch.value
  return true
}
function open(){
  if(!props.busy&&draft.value)emit('apply',kind,draft.value)
}
function dialogue(){return {kind,term:term.value,selected:product.value,options:options.value,loading:loading.value,value:value.value,mode:mode.value,draft:draft.value}}
defineExpose({correct,dialogue})
onMounted(search)
</script>
<style scoped>
label{display:block;font-weight:600}
input,select{display:block;width:100%;min-width:0;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem;background:white;color:#0f172a}
</style>
