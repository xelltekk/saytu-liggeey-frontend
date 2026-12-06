<template>
  <details class="mt-1 max-w-sm whitespace-normal" @toggle="charger">
    <summary class="cursor-pointer text-sm text-blue-700">Historique des corrections</summary>
    <p v-if="message" role="status">{{ message }}</p>
    <article v-for="r in lignes" :key="r.id" class="mt-2 border-t pt-2 text-sm">
      <strong>{{ r.auteur }}</strong> · {{ r.created_at }}<p>{{ r.motif }}</p>
      <ul><li v-for="c in r.changements" :key="c.champ">{{ c.champ }} · {{ valeur(c.ancien) }} → {{ valeur(c.nouveau) }}</li></ul>
    </article>
  </details>
</template>
<script setup>
import { ref } from 'vue'
import api from '@/services/api'
const props = defineProps({ id: Number })
const lignes = ref([]), message = ref('')
// Charge le journal privé à chaque ouverture de la ligne.
async function charger(e) {
  if (!e.target.open) return
  lignes.value = []; message.value = 'Chargement…'
  try {
    lignes.value = (await api.get('/rh/paie/bulletins/'+props.id+'/historique')).data
    message.value = lignes.value.length ? '' : 'Aucune correction enregistrée.'
  } catch { message.value = 'Historique indisponible.' }
}
// Distingue une valeur absente d'un montant nul.
function valeur(v) { return v == null ? '—' : typeof v === 'number' ? new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4}).format(v) : v }
</script>
