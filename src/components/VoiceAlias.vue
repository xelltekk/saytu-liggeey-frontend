<template>
  <div v-if="match || record || message" class="space-y-2 rounded-xl bg-teal-50 p-2 text-xs text-teal-950">
    <div v-if="match">
      <p>Mémoire de l’entreprise · « {{ match.alias }} »</p>
      <strong>{{ match.name }} · {{ match.code }}</strong>
      <button v-if="!same" type="button" class="ml-2 font-bold underline" :disabled="busy || saving" @click="$emit('use',match)">
        {{ invoices?'Voir ses factures':'Choisir cette fiche' }}
      </button>
    </div>
    <template v-if="record">
      <button v-if="!editing" type="button" class="font-semibold underline" :disabled="busy || saving" @click="begin">
        {{ kind==='client'?'Mémoriser un surnom ou une correction':'Mémoriser un nom local ou une correction' }}
      </button>
      <div v-else class="space-y-2">
        <p>Associer à <strong>{{ label }}</strong> pour les utilisateurs autorisés de cette entreprise. Aucun audio conservé dans la mémoire.</p>
        <input v-model="alias" aria-label="Expression à mémoriser" maxlength="70" class="w-full rounded-lg border p-2 text-sm text-slate-900" :disabled="saving" placeholder="Ex. Baye ou ceeb" @keydown.enter.prevent @input="message=''">
        <p>Utilisez un nom court, sans coordonnées ni montant.</p>
        <button type="button" class="mr-3 rounded-lg bg-teal-800 px-3 py-2 font-bold text-white disabled:opacity-50" :disabled="!validAlias(alias) || saving || busy" @click="remember">Partager avec l’entreprise</button>
        <button type="button" :disabled="saving" @click="editing=false">Annuler</button>
      </div>
    </template>
    <p v-if="message" role="status">{{ message }}</p>
  </div>
</template>
<script setup>
import { requestConfirmation as appConfirm } from '@/composables/useConfirm'
import { ref,computed,watch } from 'vue'
import api from '@/services/api'
import { validAlias } from './voiceMemory.mjs'

const props=defineProps({kind:String,record:Object,term:String,previous:String,busy:Boolean,invoices:Boolean})
defineEmits(['use'])
const match=ref(null),editing=ref(false),alias=ref(''),saving=ref(false),message=ref('')
const label=computed(()=>[props.record?.nom||props.record?.libelle,props.record?.code||props.record?.reference].filter(Boolean).join(' · '))
const same=computed(()=>props.record && String(props.record.id)===String(match.value?.target))
let generation=0
watch(()=>[props.kind,props.term],async ([kind,term],_,cleanup)=>{
  match.value=null
  message.value=''
  if(!validAlias(term))return
  const controller=new AbortController()
  cleanup(()=>controller.abort())
  try{
    const {data}=await api.post('/saytu-ai/aliases',{operation:'lookup',kind,alias:term.trim()},{signal:controller.signal})
    if(!controller.signal.aborted)match.value=data.entries[0]||null
  }catch{
    if(!controller.signal.aborted)message.value='Mémoire indisponible. La recherche habituelle reste accessible.'
  }
},{immediate:true})
watch(()=>props.record?.id,()=>{
  generation++
  editing.value=false
  message.value=''
  saving.value=false
},{flush:'sync'})
function begin(){
  const name=props.record.nom||props.record.libelle
  alias.value=[props.previous,props.term].find(s=>validAlias(s)&&s.trim().toLowerCase()!==name.toLowerCase())||''
  editing.value=true
  message.value=''
}
async function remember(){
  if(!validAlias(alias.value)||!props.record?.id||props.busy||saving.value)return
  const text=alias.value.trim()
  const current=generation
  if(!await appConfirm('Mémoriser « '+text+' » pour '+label.value+' ?\nCette association sera partagée dans votre entreprise.'))return
  if(current!==generation || saving.value || props.busy || alias.value.trim()!==text)return
  saving.value=true
  try{
    const {data}=await api.post('/saytu-ai/aliases',{operation:'remember',kind:props.kind,alias:text,target_id:props.record.id,confirmed:true})
    if(current!==generation)return
    editing.value=false
    message.value=data.entries.length?'Association mémorisée. Vous pouvez la retirer dans Mémoire de l’entreprise.':'Fiche indisponible.'
  }catch(e){
    if(current===generation)message.value=e.response?.status===409?'Ce nom est déjà associé à une autre fiche. Vérifiez la mémoire de l’entreprise.':'Ajout impossible. Vérifiez le nom, vos accès et la fiche.'
  }finally{if(current===generation)saving.value=false}
}
</script>
