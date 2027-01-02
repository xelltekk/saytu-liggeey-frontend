<template>
  <section v-if="kinds.length" class="rounded-xl border border-teal-200 bg-white p-3 text-sm text-slate-800">
    <button type="button" class="flex w-full items-center justify-between font-bold text-teal-800" :aria-expanded="opened" @click="toggle">
      Mémoire de l’entreprise <span>{{ opened?'Fermer':'Consulter' }}</span>
    </button>
    <div v-if="opened" class="mt-3 space-y-3">
      <p>Après avoir choisi une fiche dans une préparation, utilisez « Mémoriser » pour partager un surnom ou une correction écrite. Les enregistrements audio ne sont pas ajoutés à cette mémoire.</p>
      <div class="flex gap-2">
        <button v-for="type in kinds" :key="type" type="button" class="rounded-lg px-3 py-1" :class="kind===type?'bg-teal-800 text-white':'bg-slate-100'" :disabled="pending" @click="load(type)">{{ type==='client'?'Clients':'Produits' }}</button>
      </div>
      <p v-if="message || pending" role="status">{{ pending?'Chargement…':message }}</p>
      <p v-else-if="!rows.length">Aucune expression mémorisée.</p>
      <div v-for="row in rows" :key="row.id" class="flex items-center justify-between gap-3 border-t pt-2">
        <div class="min-w-0 break-words"><strong>{{ row.alias }}</strong><br>{{ row.name||'Fiche indisponible' }} · {{ row.code }}</div>
        <button v-if="row.removable" type="button" class="text-xs font-bold text-rose-800" :disabled="pending" @click="forget(row)">Oublier</button>
      </div>
      <button v-if="next" type="button" class="font-bold underline" :disabled="pending" @click="load(kind,next)">Voir plus</button>
      <p class="text-xs">L’auteur, un gérant ou un administrateur peut retirer une association. La fiche d’origine est conservée.</p>
    </div>
  </section>
</template>
<script setup>
import { requestConfirmation as appConfirm } from '@/composables/useConfirm'
import { ref,computed } from 'vue'
import api from '@/services/api'
const props=defineProps({access:Array})
const kinds=computed(()=>[...(props.access.includes('clients')?['client']:[]),...(props.access.includes('produits')||props.access.includes('sellPOS')?['product']:[])])
const opened=ref(false),pending=ref(false),kind=ref(''),rows=ref([]),message=ref(''),next=ref(null)
function toggle(){
  opened.value=!opened.value
  if(opened.value&&!pending.value)load(kinds.value[0])
}
async function load(type,before){
  if(pending.value)return
  pending.value=true
  message.value=''
  if(!before){rows.value=[];next.value=null}
  kind.value=type
  try{
    const {data}=await api.post('/saytu-ai/aliases',{kind:type,operation:'list',before})
    rows.value.push(...data.entries)
    next.value=data.next
  }catch{message.value='Mémoire indisponible. Vérifiez vos accès.'}
  finally{pending.value=false}
}
async function forget(row){
  const section = kind.value
  if(pending.value||!row.removable||!await appConfirm('Retirer « '+row.alias+' » pour toute l’entreprise ? La fiche sera conservée.'))return
  if(pending.value || section!==kind.value || !rows.value.includes(row))return
  pending.value=true
  message.value=''
  try{
    await api.post('/saytu-ai/aliases',{operation:'forget',kind:kind.value,id:row.id,confirmed:true})
    rows.value=rows.value.filter(item=>item.id!==row.id)
  }catch{message.value='Suppression impossible. Actualisez la liste et vérifiez vos droits.'}
  finally{pending.value=false}
}
</script>
