<template>
  <section class="space-y-3 rounded-2xl bg-white p-4 text-sm">
    <h3 class="font-bold">Préparer un encaissement</h3>
    <p class="rounded-lg bg-slate-50 p-2 text-xs">{{ initial.transcript }}</p>
    <p v-if="!initial.mode || !initial.value" class="text-amber-800">Montant ou mode non reconnu. Complétez les champs ou dictez une correction.</p>
    <p>Enregistrez uniquement un paiement déjà reçu. Aucun débit ne sera effectué sur Wave ou auprès de votre banque.</p>
    <label>Client ou numéro de facture
      <input v-model="term" type="search" placeholder="Nom ou référence" @input="reset" @keydown.enter.prevent="search">
    </label>
    <button class="font-semibold text-indigo-700" type="button" :disabled="loading || term.trim().length<2" @click="search">Chercher les factures à régler</button>
    <p v-if="loading || message" role="status" class="text-amber-800">{{ loading?'Recherche…':message }}</p>
    <VoiceAlias v-if="access.includes('clients')" kind="client" invoices :record="selected?.client" :term="searched"
      :previous="previous" :busy="busy || loading" @use="useAlias" />
    <label v-if="options.length">Facture à régler
      <select v-model="selected">
        <option :value="null">Choisir la facture</option>
        <option v-for="row in options" :key="row.id" :value="row">{{ row.numero }} · {{ row.client.nom }} · {{ Number(row.reste_a_payer).toLocaleString('fr-FR') }} {{ row.devise }}</option>
      </select>
    </label>
    <label>Montant reçu en FCFA<input v-model.number="value" type="number" min="0.01" step="0.01"></label>
    <label>Mode de paiement<select v-model="mode"><option value="">Choisir le mode</option><option v-for="(label,key) in modes" :key="key" :value="key">{{ label }}</option></select></label>
    <p v-if="selected && value>Number(selected.reste_a_payer)" class="text-red-700">Montant supérieur au solde de la facture.</p>
    <p v-if="draft" class="rounded-lg bg-teal-50 p-2">{{ draft.name }} · {{ draft.number }}<br>Solde après encaissement · {{ (draft.balance-draft.value).toLocaleString('fr-FR',{maximumFractionDigits:2}) }} {{ draft.currency }}</p>
    <div class="flex gap-3">
      <button type="button" class="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50" :disabled="busy || !draft" @click="open">Vérifier dans Paiements</button>
      <button type="button" :disabled="busy" @click="$emit('cancel')">Annuler</button>
    </div>
  </section>
</template>
<script setup>
import { computed, ref, onMounted } from 'vue'
import VoiceAlias from './VoiceAlias.vue'
import { aliasOptions } from './voiceMemory.mjs'
import api from '@/services/api'
import { suggestionsFor, modes, paymentDraft, collectible, correction } from './agentEdits.mjs'
import { canPrepare } from './assistantActions.mjs'
const props=defineProps({initial:Object,access:Array,busy:Boolean})
const emit=defineEmits(['apply','cancel'])
const term=ref(props.initial.term),value=ref(props.initial.value),mode=ref(props.initial.mode)
const selected=ref(null),options=ref([]),loading=ref(false),message=ref('')
const draft=computed(()=>canPrepare('payment',props.access)&&paymentDraft(selected.value,value.value,mode.value))
const previous=ref(''),searched=ref('')
let version=0
function reset(){
  if(searched.value)previous.value=searched.value
  searched.value=''
  version++
  options.value=[]
  selected.value=null
  message.value=''
  loading.value=false
}
async function search(){
  if(!canPrepare('payment',props.access)||term.value.trim().length<2)return
  reset()
  searched.value=term.value.trim()
  const token=version
  loading.value=true
  try{
    const {data}=await api.get('/factures',{params:{search:term.value.trim(),source:'facturation',quick:'impayees',per_page:30}})
    if(token!==version)return
    options.value=data.data.filter(collectible)
    if(!options.value.length && term.value.trim().length>=4 && !/\d/.test(term.value)){
      const {data:recent}=await api.get('/factures',{params:{source:'facturation',quick:'impayees',per_page:80}})
      if(token!==version)return
      const invoices=recent.data.filter(collectible)
      const names=suggestionsFor(term.value,invoices.map(f=>f.client),false)
      options.value=invoices.filter(f=>names.includes(f.client))
      if(options.value.length)message.value='Noms proches parmi les factures récentes. Vérifiez le client et la référence.'
    }
    if(!options.value.length)message.value='Aucune facture éligible en FCFA. Vérifiez le nom ou saisissez le numéro.'
    if(data.total>data.data.length)message.value='Résultats partiels. Précisez la recherche.'
  }catch{if(token===version)message.value='Recherche indisponible. Vérifiez vos accès.'}
  finally{if(token===version)loading.value=false}
}
async function useAlias(entry){
  if(props.busy || loading.value || !canPrepare('payment',props.access))return
  const token=++version
  loading.value=true
  options.value=[]
  selected.value=null
  message.value=''
  try{
    const data=await aliasOptions(api,'invoices',entry)
    if(token!==version)return
    options.value=data.filter(collectible)
    message.value=options.value.length?'Choisissez une facture de '+entry.name+'.':'Aucune facture éligible pour ce client.'
  }catch{if(token===version)message.value='Vérification impossible. Recherchez la référence.'}
  finally{if(token===version)loading.value=false}
}
function correct(text){
  const patch=correction(text,1,true)
  if(!patch)return false
  if(patch.term){term.value=patch.term;reset();search()}
  if(patch.mode)mode.value=patch.mode
  if(patch.value)value.value=patch.value
  return true
}
function dialogue(){return {kind:'payment',term:term.value,selected:selected.value,options:options.value,loading:loading.value,value:value.value,mode:mode.value,draft:draft.value}}
defineExpose({correct,dialogue})
function open(){
  if(!props.busy && draft.value)emit('apply','payment',draft.value)
}
onMounted(search)
</script>
<style scoped>
label{display:block;font-weight:600}
input,select{display:block;min-width:0;width:100%;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem;background:white;color:#0f172a}
</style>
