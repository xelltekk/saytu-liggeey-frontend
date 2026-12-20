<template>
  <form class="space-y-3 rounded-2xl bg-white p-4 text-sm" @submit.prevent="submit">
    <h3 class="font-bold">{{ labels[model.kind] }}</h3>
    <p class="text-xs text-slate-600">Vérifiez les champs. Rien ne sera enregistré ni envoyé depuis cette étape.</p>
    <template v-if="model.kind==='client'">
      <label>Nom ou raison sociale<input v-model="model.nom" required maxlength="191"></label>
      <label>Ville<input v-model="model.ville"></label>
      <label>Téléphone<input v-model="model.telephone" type="tel"></label>
      <label>E-mail<input v-model="model.email" type="email"></label>
    </template>
    <template v-if="model.kind==='reminder'">
      <label>Document
        <select v-model="model.topic">
          <option v-if="access.includes('devis')" value="devis">Devis</option>
          <option v-if="access.includes('factures') && !access.includes('salesOnly')" value="paiement">Facture</option>
        </select>
      </label>
      <label>Référence<input v-model="model.reference" maxlength="80" required></label>
    </template>
    <div v-for="field in fields" :key="field">
      <label>{{ field==='customer' ? 'Client ou prospect' : 'Produit du catalogue' }}
        <input v-model="model[field]" type="search" placeholder="Nom ou référence" @input="reset(field)" @keydown.enter.prevent="search(field)">
      </label>
      <button type="button" class="mt-1 font-semibold text-indigo-700" :disabled="model[field].trim().length<2 || pending[field]" @click="search(field)">
        {{ pending[field] ? 'Recherche…' : field==='customer' ? 'Rechercher un client' : 'Rechercher un produit' }}
      </button>
      <select v-if="options[field]?.length" v-model="selected[field]" :aria-label="field==='customer' ? 'Choisir le client' : 'Choisir le produit'" required>
        <option :value="null">Choisir parmi les résultats</option>
        <option v-for="row in options[field]" :key="row.id" :value="row">{{ row.nom || row.libelle }} · {{ row.code || row.reference }}</option>
      </select>
      <p v-if="messages[field]" class="text-xs text-amber-800" role="status">{{ messages[field] }}</p>
    </div>
    <template v-if="model.kind==='quote'">
      <label>Quantité<input v-model.number="model.quantity" type="number" min="0.001" step="0.001" required></label>
      <p v-if="selected.product && model.quantity>0" class="rounded-lg bg-indigo-50 p-2">
        Total HT estimé · {{ (model.quantity * Number(selected.product.prix_vente_ht || 0)).toLocaleString('fr-FR') }} FCFA
      </p>
      <p class="text-xs">Vous pourrez compléter le client et les lignes dans le devis.</p>
    </template>
    <template v-if="model.kind==='task'">
      <label>Action<select v-model="model.type_action">
        <option value="appel">Appel</option><option value="visite">Visite ou rendez-vous</option><option value="relance">Relance</option>
        <option value="email">E-mail</option><option value="autre">Autre</option>
      </select></label>
      <label>Objet<input v-model="model.objet" maxlength="191" required></label>
      <label>Date et heure locales<input v-model="model.date_action" type="datetime-local" required></label>
    </template>
    <div class="flex flex-wrap gap-3">
      <button class="rounded-xl bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50" :disabled="!valid || busy">
        {{ model.kind==='reminder' ? 'Préparer le message' : 'Ouvrir le formulaire prérempli' }}
      </button>
      <button type="button" @click="$emit('cancel')">Annuler</button>
    </div>
  </form>
</template>
<script setup>
import { computed, onMounted, reactive } from 'vue'
import { labels, canPrepare, transferPayload } from './assistantActions.mjs'
import api from '@/services/api'

const props=defineProps({initial:Object,access:Array,busy:Boolean})
const emit=defineEmits(['apply','cancel'])
const model=reactive({...props.initial})
const fields=model.kind==='quote'?['customer','product']:model.kind==='task'?['customer']:[]
const options=reactive({}), selected=reactive({customer:null,product:null})
const messages=reactive({}),pending=reactive({})
const payload=computed(()=>transferPayload(model,selected.customer,selected.product))
const valid=computed(()=>canPrepare(model.kind,props.access) && (model.kind==='reminder'
  ? model.reference.trim() && (model.topic==='devis'?props.access.includes('devis'):props.access.includes('factures')&&!props.access.includes('salesOnly'))
  : payload.value))

function reset(field) {
  options[field]=[]
  selected[field]=null
  messages[field]=''
}
async function search(field) {
  const term=model[field].trim()
  if (term.length<2 || pending[field]) return
  reset(field)
  pending[field]=true
  try {
    const product=field==='product'
    const {data}=await api.get(product?'/produits':'/clients',{params:{search:term,per_page:20,...(product?{actifs_seulement:1}:{})}})
    if (term!==model[field].trim()) return
    options[field]=data.data
    if (!data.data.length) messages[field]='Aucun résultat. Modifiez votre recherche.'
    else if (data.data.length===1 && Number(data.total)===1) selected[field]=data.data[0]
    else if (data.total>data.data.length) messages[field]='Premiers résultats affichés. Précisez votre recherche si nécessaire.'
  } catch {messages[field]='Recherche indisponible. Vérifiez votre accès.'}
  finally {pending[field]=false}
}
onMounted(()=>fields.forEach(search))
function submit(){
  if(valid.value && !props.busy) emit('apply',model.kind,payload.value || {topic:model.topic,reference:model.reference.trim()})
}
</script>
<style scoped>
label{display:block;font-weight:600}
input,select{display:block;width:100%;min-width:0;border:1px solid #cbd5e1;border-radius:.6rem;padding:.55rem;margin-top:.25rem;background:white;font-weight:400}
</style>
