<template>
  <section class="space-y-3 rounded-2xl bg-white p-4 text-sm">
    <h3 class="font-bold">Habitudes d’achat</h3>
    <p class="text-xs">{{ initial.transcript }}</p>
    <label class="block font-semibold">Client, code ou surnom
      <input v-model="term" class="mt-1 w-full rounded-lg border p-2" type="search" @input="reset" @keydown.enter.prevent="search">
    </label>
    <button type="button" class="font-semibold text-indigo-700" :disabled="loading || !term.trim()" @click="search">Chercher le client</button>
    <VoiceAlias kind="client" :term="searched" :record="selected" :busy="busy || loading" @use="useAlias" />
    <select v-if="clients.length" v-model="selected" aria-label="Client à analyser" class="w-full rounded-lg border p-2" @change="analyse">
      <option :value="null">Choisir le client</option>
      <option v-for="row in clients" :key="row.id" :value="row">{{ row.nom }} · {{ row.code }}</option>
    </select>
    <p v-if="loading || notice" role="status" class="text-amber-900">{{ loading?'Recherche…':notice }}</p>
    <template v-if="history">
      <p class="rounded-lg bg-indigo-50 p-2"><strong>{{ history.client.name }}</strong> · {{ history.invoices }} facture(s) analysée(s)</p>
      <p class="text-xs">Les 20 dernières factures admissibles sur 12 mois, caisse comprise. Les brouillons, annulations et factures avec avoir actif sont exclus. Jusqu’à 10 produits achetés au moins deux fois. Les quantités les plus fréquentes sont proposées au prix actuel.</p>
      <p v-if="!items.length">Aucun produit récurrent disponible. Il faut au moins deux achats du même article.</p>
      <div v-for="row in items" :key="row.id" class="space-y-1 border-t pt-2">
        <label class="flex items-center gap-2 font-bold"><input type="checkbox" v-model="row.chosen" :disabled="!canOrder">{{ row.name }} · {{ row.reference }}</label>
        <p class="text-xs">{{ row.count }} achats · Dernier le {{ row.last.split('-').reverse().join('/') }} · {{ Number(row.price).toLocaleString('fr-FR') }} FCFA HT / {{ row.unit }}</p>
        <label v-if="canOrder" class="flex items-center justify-between">Quantité
          <input class="w-24 rounded border p-1" type="number" step="0.001" min="0.001" v-model.number="row.quantity" :disabled="!row.chosen">
        </label>
      </div>
      <template v-if="canOrder && items.length">
        <p v-if="draft" class="rounded-lg bg-teal-50 p-2 font-bold">Total HT estimé · {{ total.toLocaleString('fr-FR') }} FCFA</p>
        <p v-else>Choisissez au moins un article avec un prix et une quantité valides.</p>
        <p class="text-xs">Le stock n’est pas réservé. Vérifiez les lignes dans Commandes clients avant de confirmer.</p>
        <button type="button" :disabled="busy || !draft || loading" class="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50" @click="open">Vérifier la commande</button>
      </template>
      <p v-else-if="!canOrder">Consultation seule avec vos droits actuels.</p>
    </template>
    <button type="button" class="ml-2 px-2 py-1" @click="$emit('cancel')">Fermer</button>
  </section>
</template>
<script setup>
import {ref,computed,onMounted} from 'vue'
import api from '@/services/api'
import VoiceAlias from './VoiceAlias.vue'
import {aliasOptions} from './voiceMemory.mjs'
import {suggestionsFor,correction} from './agentEdits.mjs'
import {canPrepare} from './assistantActions.mjs'
import {buildOrder} from './assistantBatches.mjs'
const props=defineProps({initial:Object,access:Array,busy:Boolean})
const emit=defineEmits(['apply','cancel'])
const term=ref(props.initial.term),searched=ref(''),clients=ref([]),selected=ref(null)
const notice=ref(''),loading=ref(false),history=ref(null),items=ref([])
const canOrder=computed(()=>canPrepare('order',props.access))
const draft=computed(()=>canOrder.value&&buildOrder(history.value,items.value))
const total=computed(()=>draft.value.lines.reduce((total,l)=>total+Number(l.prix)*Number(l.quantite),0))
let token=0
function reset(){
  token++
  searched.value=notice.value=''
  clients.value=items.value=[]
  selected.value=history.value=null
  loading.value=false
}
async function search(){
  if(!term.value.trim()||!canPrepare('habits',props.access))return
  reset()
  const id=token
  const q=searched.value=term.value.trim()
  loading.value=true
  try{
    const {data}=await api.get('/clients',{params:{search:q,statut:'actif',per_page:20}})
    if(id!==token)return
    let rows=data.data
    if(!rows.length&&q.length>=4&&!/\d/.test(q)){
      const recent=await api.get('/clients',{params:{statut:'actif',per_page:80}})
      rows=suggestionsFor(q,recent.data.data,false)
    }
    if(id!==token)return
    clients.value=rows
    if(!rows.length)notice.value='Aucune correspondance directe. Vérifiez les suggestions ou le code client.'
  }catch{if(id===token)notice.value='Recherche indisponible.'}
  finally{if(id===token)loading.value=false}
}
async function useAlias(entry){
  if(loading.value)return
  reset()
  const id=token
  loading.value=true
  try{
    const rows=await aliasOptions(api,'client',entry)
    if(id!==token)return
    if(!rows.length){notice.value='Fiche indisponible.';return}
    clients.value=rows
    selected.value=rows[0]
    await analyse()
  }catch{if(id===token)notice.value='Client indisponible.'}
  finally{if(id===token)loading.value=false}
}
async function analyse(){
  const id=++token
  history.value=null
  notice.value=''
  items.value=[]
  loading.value=false
  if(!selected.value||!canPrepare('habits',props.access))return
  loading.value=true
  try{
    const {data}=await api.post('/saytu-ai/habits',{client_id:selected.value.id})
    if(id!==token||data.client.id!==selected.value.id)return
    history.value=data
    items.value=data.items.map(row=>({...row,chosen:Number(row.price)>0}))
  }catch(e){if(id===token)notice.value=e.response?.status===422?'Sélectionnez un client identifié.':'Historique indisponible. Vérifiez vos accès.'}
  finally{if(id===token)loading.value=false}
}
function dialogue(){
  return {kind:'order',selected:selected.value,options:clients.value,loading:loading.value,draft:!loading.value&&draft.value}
}
function correct(text){
  if(loading.value)return false
  const change=correction(text,items.value.length||1)
  if(change?.customer){term.value=change.customer;search();return true}
  const row=items.value[change?.index]
  if(!row?.chosen || !(change.quantity>0) || Object.keys(change).length!==2)return false
  row.quantity=change.quantity
  return true
}
defineExpose({correct,dialogue})
function open(){
  if(!props.busy&&!loading.value&&draft.value)emit('apply','order',draft.value)
}
onMounted(search)
</script>
