<template>
  <section class="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-lg font-bold text-slate-900">{{ titles[mode] }}</h2>
      <label v-if="monthly" class="flex items-center gap-2 text-sm">
        Mois
        <input v-model="month" type="month" class="input w-auto" :disabled="loading || !!busy || hasChanges" @change="datePaiement = ''; progressionLot = ''; erreursLot = []; load()" />
      </label>
    </div>
    <p v-if="loading" role="status">Chargement…</p>
    <div v-else-if="error" role="alert" class="flex flex-wrap items-center gap-3">
      <span>{{ error }}</span>
      <button type="button" class="btn-secondary" @click="load(page)">Réessayer</button>
    </div>
    <template v-else-if="mode === 'dossier'">
      <RhPayrollProfile :key="employeeId" :employee-id="Number(employeeId)" :month="month" />
      <div class="grid gap-3 sm:grid-cols-2">
        <section v-for="group in dossierGroups" :key="group.key" class="rounded-md border border-slate-200 p-3">
          <h3 class="font-semibold">{{ group.label }}</h3>
          <p v-if="!group.items.length" class="mt-2 text-sm text-slate-600">Aucun élément.</p>
          <ul v-else class="mt-2 divide-y divide-slate-100 text-sm">
            <li v-for="item in group.items" :key="item.id" class="flex flex-wrap items-center justify-between gap-1 py-2">
              <span>{{ item.label }}</span>
              <button v-if="group.key === 'documents'" type="button" class="text-blue-700 underline" :disabled="!!busy"
                      @click="downloadDocument(item)">Télécharger</button>
              <span v-else class="text-slate-600">{{ item.detail }}</span>
            </li>
          </ul>
        </section>
      </div>
    </template>
    <template v-else-if="mode === 'conges-equipe'">
      <p class="text-sm text-slate-600">Donnez votre avis sur les demandes de votre équipe. La direction prend la décision finale.</p>
      <p v-if="!data.demandes?.length" class="text-sm text-slate-600">Aucune demande d’équipe en attente.</p>
      <ul v-else class="divide-y divide-slate-100">
        <li v-for="item in data.demandes" :key="item.id" class="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <strong>{{ staffName(item.employe) }}</strong>
            <p class="text-sm">{{ item.type_conge?.libelle || 'Congé' }} · {{ dateText(item.date_debut) }} – {{ dateText(item.date_fin) }}</p>
          </div>
          <span v-if="item.avis_responsable" class="text-sm">Avis {{ avisLabel(item.avis_responsable) }}</span>
          <div v-else class="flex flex-wrap gap-2">
            <button type="button" class="btn-secondary" :disabled="!!busy" @click="giveOpinion(item, 'favorable')">Favorable</button>
            <button type="button" class="btn-secondary" :disabled="!!busy" @click="giveOpinion(item, 'defavorable')">Défavorable</button>
          </div>
        </li>
      </ul>
      <div v-if="data.dernier > 1" class="flex gap-2">
        <button type="button" class="btn-secondary" :disabled="page <= 1 || !!busy" @click="load(page - 1)">Précédent</button>
        <button type="button" class="btn-secondary" :disabled="page >= data.dernier || !!busy" @click="load(page + 1)">Suivant</button>
      </div>
    </template>
    <template v-else-if="mode === 'preparation-paie'">
      <p class="text-sm text-slate-600">Vérifiez les pointages et préparez les variables du mois avant de générer les bulletins.</p>
      <div class="flex flex-wrap gap-2" aria-label="Filtrer les salariés par état">
        <button v-for="option in payrollStates" :key="option.id" type="button" class="btn-secondary"
                :aria-pressed="stateFilter === option.id" :class="{ 'ring-2 ring-blue-600': stateFilter === option.id }"
                @click="stateFilter = option.id">
          {{ option.label }} ({{ (data.lignes || []).filter(row => !option.id || row.etat_bulletin === option.id).length }})
        </button>
      </div>
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="prepareTeam">
        <label>Date de paiement<input v-model="datePaiement" class="input" type="date" required :disabled="!!busy" /></label>
        <button class="btn-primary" :disabled="!!busy || hasChanges || !data.lignes?.some(r => r.etat_bulletin === 'a_preparer')">Préparer les brouillons du mois</button>
      </form>
      <p v-if="progressionLot" role="status">{{ progressionLot }}</p>
      <ul v-if="erreursLot.length" role="alert"><li v-for="message in erreursLot" :key="message">{{ message }}</li></ul>
      <button type="button" class="btn-secondary" :disabled="!data.lignes?.length || !!busy || hasChanges" @click="exportPayroll">Exporter les lignes enregistrées</button>
      <p v-if="hasChanges" class="text-sm text-slate-600">Enregistrez les lignes modifiées pour pouvoir les exporter.</p>
      <p v-if="!data.lignes?.length">Aucun salarié pour ce mois.</p>
      <p v-else-if="!payrollRows.length">Aucun salarié dans cet état.</p>
      <article v-for="row in payrollRows" :key="row.id" class="space-y-2 rounded-md border border-slate-200 p-3">
        <p v-if="row.alertes?.length" class="font-semibold text-amber-800">À vérifier · {{ row.alertes.join(' ') }}</p>
        <form @submit.prevent="savePayroll(row)">
        <div class="flex flex-wrap items-center justify-between gap-2">
        <strong>{{ staffName(row) }} · {{ row.matricule }}</strong>
          <span class="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800">{{ payrollStates.find(option => option.id === row.etat_bulletin)?.label || 'À préparer' }}</span>
        </div>
        <p class="text-sm text-slate-600">{{ duration(row.minutes_pointees) }} pointées · {{ row.conges_approuves }} demande(s) de congé approuvée(s)</p>
        <div class="mt-2 grid items-end gap-2 sm:grid-cols-4">
          <label class="text-sm">Heures supp. (minutes)<input v-model.number="row.variables.minutes_supplementaires" type="number" class="input" min="0" max="44640" required :disabled="!!busy" /></label>
          <label class="text-sm">Montant des heures supp.<input v-model.number="row.variables.montant_heures" type="number" class="input" step="0.01" min="0" required :disabled="!!busy" /></label>
          <label class="text-sm">Primes<input v-model.number="row.variables.primes" type="number" class="input" min="0" max="999999999999" step="0.01" required :disabled="!!busy" /></label>
          <label class="text-sm">Avances<input v-model.number="row.variables.avances" type="number" class="input" min="0" max="999999999999" step="0.01" required :disabled="!!busy" /></label>
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="btn-primary" :disabled="!!busy || !isDirty(row)">Enregistrer</button>
            <button v-if="isDirty(row)" type="button" class="btn-secondary" :disabled="!!busy" @click="Object.assign(row.variables, saved[row.id])">Annuler</button>
          </div>
        </div>
        </form>
        <div class="flex flex-wrap items-center gap-2">
          <RouterLink class="btn-secondary" :aria-disabled="hasChanges" @click="hasChanges && $event.preventDefault()"
                      :to="{ name: 'rh', query: { tab: 'paie', employe: row.id, mois: month, corriger: row.alertes?.length && row.etat_bulletin === 'brouillon' ? '1' : undefined, ouvrir: row.etat_bulletin === 'a_preparer' ? '1' : undefined } }">
            {{ row.alertes?.length ? 'Corriger le bulletin' : row.etat_bulletin === 'a_preparer' ? 'Préparer le bulletin' : 'Voir le bulletin' }}
          </RouterLink>
          <button type="button" class="btn-secondary" :aria-expanded="profileEmployee === row.id"
                  @click="profileEmployee = profileEmployee === row.id ? null : row.id">Profil de paie</button>
          <span v-if="!row.profil_mois_effet" class="text-xs text-slate-600">Aucun profil applicable à ce mois</span>
        </div>
        <RhPayrollProfile v-if="profileEmployee === row.id" :employee-id="row.id" :month="month"
                          @saved="reloadAfterProfile(row, $event)" />
      </article>
    </template>
    <template v-else>
      <p class="text-sm text-slate-600">Les mouvements et les congés portent sur le mois choisi. L’effectif correspond à la situation actuelle.</p>
      <p v-if="!data.services?.length">Aucun salarié à afficher.</p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50"><tr>
            <th scope="col" class="p-3">Service</th><th scope="col" class="p-3">Effectif actuel</th>
            <th scope="col" class="p-3">Entrées</th><th scope="col" class="p-3">Sorties</th><th scope="col" class="p-3">Congés approuvés</th>
          </tr></thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in data.services" :key="row.id">
              <th scope="row" class="p-3">{{ row.nom }}</th><td class="p-3">{{ row.effectif_actuel }}</td>
              <td class="p-3">{{ row.entrees }}</td><td class="p-3">{{ row.sorties }}</td><td class="p-3">{{ row.conges_approuves }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/services/api'
import RhPayrollProfile from './RhPayrollProfile.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'

const props = defineProps({ mode: { type: String, required: true }, employeeId: [String, Number] })
const toast = useToast()
const { confirm: askConfirm } = useConfirm()
const titles = {
  dossier: 'Dossier salarié',
  'conges-equipe': 'Congés de mon équipe',
  'preparation-paie': 'Paie du mois',
  'indicateurs-direction': 'Indicateurs de direction',
}
const urls = {
  dossier: `/rh/employes/${props.employeeId}/dossier`,
  'conges-equipe': '/rh/conges-equipe',
  'preparation-paie': '/rh/preparation-paie',
  'indicateurs-direction': '/rh/indicateurs-direction',
}
const today = new Date()
const month = ref(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`)
const page = ref(1)
const loading = ref(true)
const busy = ref(null)
const error = ref('')
const data = reactive({})
const saved = reactive({})
const monthly = computed(() => ['preparation-paie', 'indicateurs-direction'].includes(props.mode))
const hasChanges = computed(() => (data.lignes || []).some(isDirty))
const profileEmployee = ref(null)
const stateFilter = ref('')
const payrollStates = [
  { id: '', label: 'Tous' },
  { id: 'a_preparer', label: 'À préparer' },
  { id: 'brouillon', label: 'Brouillons' },
  { id: 'valide', label: 'À remettre' },
  { id: 'remis', label: 'Remis' },
]
const datePaiement = ref('')
const progressionLot = ref('')
const erreursLot = ref([])
// Recharge les contrôles sans perdre les variables saisies sur les autres lignes.
async function reloadAfterProfile(row, versions) {
  row.profil_mois_effet = versions.find(v => v.mois_effet <= month.value)?.mois_effet
  await refreshAlerts(row)
}
// Actualise les anomalies après une correction du profil ou des variables.
async function refreshAlerts(row) {
  const result = await api.get(urls['preparation-paie'], { params: { mois: month.value } })
  const updated = result.data.lignes.find(r => r.id === row.id)
  if (updated) row.alertes = updated.alertes
}
// Prépare les salariés successivement pour autoriser la reprise après une interruption.
async function prepareTeam() {
  if (busy.value || hasChanges.value) return
  const rows = data.lignes.filter(r => r.etat_bulletin === 'a_preparer')
  busy.value = 'lot'
  erreursLot.value = []
  let crees = 0, existants = 0
  try {
    for (const [i,row] of rows.entries()) {
      progressionLot.value = `Préparation de ${i+1} sur ${rows.length} · ${staffName(row)}`
      try {
        const result = await api.post('/rh/paie/preparer-brouillon', { employe_id: row.id, periode: month.value, date_paiement: datePaiement.value })
        if (result.data.etat === 'cree') crees++
        else existants++
      } catch (e) {
        erreursLot.value.push(staffName(row) + ' · ' + (Object.values(e.response?.data?.errors || {}).flat()[0] || e.response?.data?.message || 'Connexion interrompue. Relancez la préparation.'))
        if (!e.response || e.response.status !== 422) break
      }
    }
    progressionLot.value = `${crees} brouillon(s) créé(s) · ${existants} déjà préparé(s) · ${erreursLot.value.length} dossier(s) à vérifier.`
    await load()
  } finally { busy.value = null }
}
const payrollRows = computed(() => (data.lignes || []).filter(row => !stateFilter.value || stateFilter.value === row.etat_bulletin).sort((a,b) => Number(!!b.alertes?.length) - Number(!!a.alertes?.length)))
const labels = {
  en_attente: 'En attente', approuve: 'Approuvé', refuse: 'Refusé', annule: 'Annulé',
  inscrit: 'Inscrit', en_cours: 'En cours', termine: 'Terminé',
}
const dossierGroups = computed(() => [
  { key: 'documents', label: 'Documents récents', items: (data.documents || []).map(item => ({ id: item.id, label: item.titre })) },
  { key: 'conges', label: 'Congés récents', items: (data.conges || []).map(item => ({
    id: item.id, label: item.type_conge?.libelle || 'Congé',
    detail: `${dateText(item.date_debut)} – ${dateText(item.date_fin)} · ${labels[item.statut] || item.statut}`,
  })) },
  { key: 'materiels', label: 'Matériel attribué', items: (data.materiels || []).map(item => ({
    id: item.id, label: item.materiel?.libelle || 'Matériel',
    detail: item.date_restitution_prevue ? `À restituer le ${dateText(item.date_restitution_prevue)}` : '',
  })) },
  { key: 'formations', label: 'Formations récentes', items: (data.formations || []).map(item => ({
    id: item.id, label: item.formation?.titre || 'Formation', detail: labels[item.statut] || item.statut,
  })) },
])

function staffName(person) { return [person?.prenom, person?.nom].filter(Boolean).join(' ') }
function avisLabel(value) { return value === 'favorable' ? 'favorable' : 'défavorable' }
function dateText(value) { return value ? String(value).slice(0, 10).split('-').reverse().join('/') : '—' }
function duration(minutes) { return `${Math.floor(minutes / 60)} h ${minutes % 60} min` }
function isDirty(row) { return Object.keys(row.variables).some(key => Number(row.variables[key]) !== Number(saved[row.id]?.[key])) }

// Charge uniquement les données de l’écran ouvert.
async function load(nextPage = 1) {
  loading.value = true
  profileEmployee.value = null
  error.value = ''
  try {
    const params = monthly.value ? { mois: month.value } : { page: nextPage }
    const result = (await api.get(urls[props.mode], { params })).data
    Object.assign(data, result)
    for (const row of result.lignes || []) saved[row.id] = { ...row.variables }
    page.value = result.page || 1
  } catch (e) {
    error.value = e.response?.data?.message || 'Impossible de charger cet écran RH.'
  } finally {
    loading.value = false
  }
}

// Demande confirmation avant de transmettre l’avis définitif du responsable.
async function giveOpinion(item, avis) {
  if (busy.value) return
  busy.value = item.id
  try {
    if (!await askConfirm({ title: 'Transmettre l’avis', message: `Confirmer l’avis ${avisLabel(avis)} pour ${staffName(item.employe)} ?`, confirmLabel: 'Transmettre' })) return
    const result = await api.put(`/rh/conges/${item.id}/avis-responsable`, { avis })
    item.avis_responsable = result.data.avis_responsable
    toast.success('Avis transmis à la direction.')
  } catch (e) {
    toast.error(e.response?.data?.message || 'Impossible de transmettre cet avis.')
  } finally {
    busy.value = null
  }
}

// Enregistre une ligne de préparation pour le mois affiché.
async function savePayroll(row) {
  busy.value = row.id
  try {
    const { data: result } = await api.put(`/rh/preparation-paie/${row.id}`, { ...row.variables, mois: month.value })
    for (const key of Object.keys(row.variables)) row.variables[key] = result[key]
    saved[row.id] = { ...row.variables }
    await refreshAlerts(row)
    toast.success('Variables enregistrées.')
  } catch (e) {
    toast.error(e.response?.data?.message || 'Impossible d’enregistrer les variables.')
  } finally {
    busy.value = null
  }
}

// Télécharge un fichier déjà autorisé par l’API via le client authentifié.
async function downloadDocument(item) {
  busy.value = item.id
  try {
    const response = await api.get(`/rh/documents/${item.id}/telecharger`, { responseType: 'blob' })
    const name = /filename="?([^";]+)"?/i.exec(response.headers['content-disposition'] || '')?.[1]
    download(response.data, name || item.label)
  } catch {
    toast.error('Impossible de télécharger ce document.')
  } finally {
    busy.value = null
  }
}

// Exporte les données affichées en neutralisant les formules de tableur.
function exportPayroll() {
  const csv = value => {
    const text = String(value ?? '')
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const rows = [
    ['Matricule', 'Salarié', 'Minutes pointées', 'Demandes de congé approuvées', 'Minutes supplémentaires', 'Montant des heures supplémentaires', 'Primes', 'Avances'],
    ...data.lignes.map(row => [row.matricule, staffName(row), row.minutes_pointees, row.conges_approuves,
      row.variables.minutes_supplementaires, row.variables.montant_heures, row.variables.primes, row.variables.avances]),
  ]
  download(new Blob(['\uFEFF', rows.map(row => row.map(csv).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), `preparation-paie-${month.value}.csv`)
}

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

onMounted(() => load())
</script>
