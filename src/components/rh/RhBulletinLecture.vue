<template>
  <section class="panel" aria-label="Votre bulletin de paie">
    <h3 class="font-bold">Votre bulletin de paie</h3>
    <p v-if="erreur" role="alert">{{ erreur }} <button class="btn-secondary" @click="ouvrir">Réessayer</button></p>
    <template v-if="url">
      <a :href="url" download="bulletin-paie.pdf" class="btn-secondary">Télécharger le PDF</a>
      <iframe title="Votre bulletin de paie" class="mt-2 w-full" style="height:65vh" :src="url"></iframe>
    </template>
    <p v-else-if="!erreur" role="status">Ouverture du bulletin…</p>
  </section>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import api from '@/services/api'
import { useNotificationsStore } from '@/stores/notifications'
const props = defineProps({ id: {type: String, required: true} })
const store = useNotificationsStore()
const url = ref(''), erreur = ref('')
let actif = true
// Ouvre uniquement le PDF autorisé puis enregistre la lecture de cette alerte.
async function ouvrir() {
  erreur.value = ''
  try {
    if (!/^\d+$/.test(props.id)) throw Error()
    if (!url.value) {
      const { data } = await api.get('/rh/paie/bulletins/'+props.id+'/telecharger', { responseType:'blob' })
      if (!actif) return
      if (await data.slice(0,5).text() !== '%PDF-') throw Error()
      if (!actif) return
      url.value = URL.createObjectURL(new Blob([data], {type:'application/pdf'}))
    }
    if (!await store.markRead('rh_bulletin:'+props.id)) erreur.value = 'Lecture non enregistrée.'
  } catch { erreur.value = 'Impossible d’ouvrir ce bulletin.' }
}
onMounted(ouvrir)
onBeforeUnmount(() => { actif = false; if (url.value) URL.revokeObjectURL(url.value) })
</script>
