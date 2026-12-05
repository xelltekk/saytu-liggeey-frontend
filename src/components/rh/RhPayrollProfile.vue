<template>
  <section class="rounded-lg border border-slate-200 bg-slate-50 p-3">
    <h3 class="font-bold">Profil de paie</h3>
    <p class="text-sm text-slate-600">La version en vigueur au mois choisi préremplit le prochain bulletin.</p>
    <p v-if="loading" role="status" class="mt-2 text-sm">Chargement…</p>
    <div v-else-if="loadError" class="mt-2">
      <p role="alert">{{ loadError }}</p>
      <button type="button" class="btn-secondary mt-2" @click="load">Réessayer</button>
    </div>
    <template v-else>
      <form class="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5" @submit.prevent="save">
        <label class="text-sm">Mois d’effet<input v-model="form.mois_effet" type="month" class="input" required /></label>
        <label class="text-sm">Salaire de base<input v-model.number="form.salaire_base" type="number" class="input" min="0" max="99999999999" step="0.01" required /></label>
        <label class="text-sm">Primes fixes<input v-model.number="form.primes_fixes" type="number" class="input" min="0" max="99999999999" step="0.01" required /></label>
        <label class="text-sm">Mode de paiement
          <select v-model="form.mode_paiement" class="input">
            <option v-for="[id, label] in modes" :key="id" :value="id">{{ label }}</option>
          </select>
        </label>
        <fieldset class="space-y-2 sm:col-span-2 lg:col-span-5">
          <legend class="font-semibold">Gains récurrents</legend>
          <div v-for="(gain,i) in form.gains" :key="i" class="grid gap-2 sm:grid-cols-5">
            <label>Libellé<input class="input" v-model.trim="gain.libelle" maxlength="80" required /></label>
            <label>Montant mensuel<input class="input" v-model.number="gain.montant" type="number" min="0.01" step="0.01" required /></label>
            <label>Du mois de<input class="input" v-model="gain.debut" type="month" required /></label>
            <label>Jusqu’à (facultatif)<input class="input" v-model="gain.fin" type="month" :min="gain.debut" /></label>
            <button type="button" class="btn-secondary" @click="form.gains.splice(i,1)">Retirer</button>
          </div>
          <button type="button" class="btn-secondary" :disabled="form.gains.length >= 16" @click="form.gains.push({libelle:'', montant:null, debut:form.mois_effet, fin:''})">+ Gain récurrent</button>
        </fieldset>
        <button type="submit" class="btn-primary" :disabled="saving">{{ saving ? 'Enregistrement…' : 'Ajouter une version' }}</button>
        <p v-if="saveError" role="alert" class="text-sm text-red-700 sm:col-span-2 lg:col-span-5">{{ saveError }}</p>
      </form>
      <details v-if="versions.length" class="mt-3">
        <summary class="cursor-pointer text-sm font-semibold">Historique ({{ versions.length }})</summary>
        <ul class="mt-2 divide-y divide-slate-200 text-sm">
          <li v-for="row in versions" :key="row.id" class="py-2">
            <strong>{{ row.mois_effet }}</strong> · Base {{ money(row.salaire_base) }} · Primes fixes {{ money(row.primes_fixes) }} · {{ modes.find(([id]) => id === row.mode_paiement)?.[1] }}
            <span v-if="row.created_at" class="block text-xs text-slate-500">Enregistré le {{ row.created_at.slice(0, 10).split('-').reverse().join('/') }}</span>
          </li>
        </ul>
      </details>
    </template>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import api from '@/services/api'
import { useToast } from '@/composables/useToast'

const props = defineProps({ employeeId: { type: Number, required: true }, month: { type: String, required: true } })
const emit = defineEmits(['saved'])
const toast = useToast()
const url = `/rh/preparation-paie/${props.employeeId}/profil`
const modes = [
  ['virement', 'Virement'], ['especes', 'Espèces'], ['cheque', 'Chèque'], ['carte_bancaire', 'Carte bancaire'],
  ['mobile_money', 'Mobile money'], ['wave', 'Wave'], ['orange_money', 'Orange Money'], ['free_money', 'Free Money'], ['autre', 'Autre'],
]
const form = reactive({ mois_effet: props.month, salaire_base: '', primes_fixes: 0, mode_paiement: 'virement', gains: [] })
const versions = ref([])
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const saveError = ref('')
const money = value => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)

// Affiche l’historique et reprend la version en vigueur comme point de départ.
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const { data } = await api.get(url)
    versions.value = data.versions
    const current = versions.value.find(item => item.mois_effet <= props.month)
    if (current) {
      form.salaire_base = Number(current.salaire_base)
      form.primes_fixes = Number(current.primes_fixes)
      form.mode_paiement = current.mode_paiement
      form.gains = (current.gains || []).map(gain => ({ ...gain }))
    }
  } catch (e) {
    loadError.value = e.response?.data?.message || 'Impossible de charger le profil.'
  } finally {
    loading.value = false
  }
}

// Ajoute une version et actualise l’historique affiché.
async function save() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    const { data } = await api.post(url, { ...form })
    versions.value = data.versions
    emit('saved', versions.value)
    toast.success('Version du profil enregistrée.')
  } catch (e) {
    saveError.value = e.response?.data?.errors?.mois_effet?.[0] || e.response?.data?.message || 'Impossible d’enregistrer la version.'
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>
