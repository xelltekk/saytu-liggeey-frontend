<template>
  <div>
    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
      <div class="flex flex-col md:flex-row gap-3">
        <input v-model="filters.search" @input="onSearchInput" type="search" placeholder="🔍 Référence, client..." class="input flex-1" />
        <select v-model="filters.mode_paiement" @change="loadPaiements(1)" class="input md:w-48">
          <option value="">Tous modes</option>
          <option value="virement">Virement</option>
          <option value="cheque">Chèque</option>
          <option value="especes">Espèces</option>
          <option value="wave">Wave</option>
          <option value="orange_money">Orange Money</option>
          <option value="free_money">Free Money</option>
          <option value="carte_bancaire">Carte bancaire</option>
          <option value="autre">Autre</option>
        </select>
        <select v-model="filters.statut" @change="loadPaiements(1)" class="input md:w-40">
          <option value="">Tous statuts</option>
          <option value="valide">Validés</option>
          <option value="en_attente">En attente</option>
          <option value="rejete">Rejetés</option>
          <option value="annule">Annulés</option>
        </select>
        <button v-if="!isCaissier" @click="exporterCSV" :disabled="exportLoading" class="btn-secondary whitespace-nowrap">
          <span v-if="exportLoading">⏳ Export...</span>
          <span v-else>📥 Exporter CSV</span>
        </button>
        <button v-if="!isCaissier" @click="openCreate" class="btn-primary whitespace-nowrap">+ Nouveau paiement</button>
      </div>
    </div>

    <!-- Stats -->
    <p v-if="etatStats === 'chargement'" role="status">Chargement des paiements validés…</p>
    <button v-else-if="etatStats === 'erreur'" class="btn-secondary" @click="loadStats">Indicateurs indisponibles · Réessayer</button>
    <div v-else class="stat-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 mb-4">
      <button type="button" @click="applyPaiementPeriod('')" class="text-left bg-white rounded-lg border p-3 transition hover:-translate-y-0.5 hover:border-xelltekk-300 hover:shadow-sm" :class="periodCardClass('')">
        <div class="text-xs text-gray-500 uppercase">{{ isCaissier ? 'Mes paiements validés' : 'Paiements validés' }}</div>
        <div class="text-2xl font-bold text-gray-900">{{ stats.total || 0 }}</div>
      </button>
      <button type="button" @click="applyPaiementPeriod('mois')" class="text-left bg-white rounded-lg border p-3 transition hover:-translate-y-0.5 hover:border-xelltekk-300 hover:shadow-sm" :class="periodCardClass('mois')">
        <div class="text-xs text-gray-500 uppercase">Validés ce mois</div>
        <div class="text-xl font-bold text-blue-600">{{ formatPrice(stats.mois) }}</div>
      </button>
      <button type="button" @click="applyPaiementPeriod('annee')" class="text-left bg-white rounded-lg border p-3 transition hover:-translate-y-0.5 hover:border-xelltekk-300 hover:shadow-sm" :class="periodCardClass('annee')">
        <div class="text-xs text-gray-500 uppercase">Validés cette année</div>
        <div class="text-xl font-bold text-green-600">{{ formatPrice(stats.annee) }}</div>
      </button>
    </div>

    <p v-if="filters.date_to && filters.statut === 'valide'" class="mb-3 text-sm font-medium text-slate-700">
      Paiements validés · FCFA · {{ filters.date_from ? 'Du ' + formatDate(filters.date_from) + ' au ' : 'Jusqu’au ' }}{{ formatDate(filters.date_to) }}
      <button class="ml-2 underline" @click="clearPeriod">Toutes les opérations</button>
    </p>
    <div data-inline-modal-workspace></div>

    <div v-if="loading" class="bg-white rounded-lg p-12 text-center text-gray-500">Chargement...</div>

    <div v-else class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <SortableTh column="reference" :active="sort.key === 'reference'" :icon="sortIcon('reference')" @sort="toggleSort">Référence</SortableTh>
              <SortableTh column="client" :active="sort.key === 'client'" :icon="sortIcon('client')" @sort="toggleSort">Client</SortableTh>
              <SortableTh column="date" :active="sort.key === 'date'" :icon="sortIcon('date')" align="center" @sort="toggleSort">Date</SortableTh>
              <SortableTh column="montant" :active="sort.key === 'montant'" :icon="sortIcon('montant')" align="right" @sort="toggleSort">Montant</SortableTh>
              <SortableTh column="affecte" :active="sort.key === 'affecte'" :icon="sortIcon('affecte')" align="right" @sort="toggleSort">Affecté</SortableTh>
              <SortableTh column="non_affecte" :active="sort.key === 'non_affecte'" :icon="sortIcon('non_affecte')" align="right" @sort="toggleSort">Écart</SortableTh>
              <SortableTh column="mode" :active="sort.key === 'mode'" :icon="sortIcon('mode')" align="center" @sort="toggleSort">Mode</SortableTh>
              <SortableTh column="statut" :active="sort.key === 'statut'" :icon="sortIcon('statut')" align="center" @sort="toggleSort">Statut</SortableTh>
              <SortableTh column="factures" :active="sort.key === 'factures'" :icon="sortIcon('factures')" @sort="toggleSort">Factures</SortableTh>
              <th class="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="p in sortedPaiements" :key="p.id" class="hover:bg-gray-50">
              <td class="px-4 py-3 text-sm font-mono text-gray-600">{{ p.reference }}</td>
              <td class="px-4 py-3">
                <div class="text-sm font-medium text-gray-900">{{ p.client?.nom || 'Client non renseigné' }}</div>
                <div class="text-xs text-gray-500">{{ p.client?.code || '–' }}</div>
              </td>
              <td class="px-4 py-3 text-sm text-center text-gray-600">{{ formatDate(p.date_paiement) }}</td>
              <td class="px-4 py-3 text-right font-mono font-semibold text-green-700">{{ formatPrice(p.montant) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm text-blue-700">{{ formatPrice(p.montant_affecte) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm" :class="parseFloat(p.montant_non_affecte || 0) > 0 ? 'text-orange-700 font-semibold' : 'text-gray-400'">
                {{ parseFloat(p.montant_non_affecte || 0) > 0 ? formatPrice(p.montant_non_affecte) : '–' }}
              </td>
              <td class="px-4 py-3 text-center">
                <span class="badge text-xs" :class="modeBadge(p.mode_paiement)">{{ modeLabel(p.mode_paiement) }}</span>
              </td>
              <td class="px-4 py-3 text-center">
                <span class="badge text-xs" :class="statutBadge(p.statut)">{{ statutLabel(p.statut) }}</span>
              </td>
              <td class="px-4 py-3 text-xs text-gray-600">
                <div v-if="p.factures.length" class="space-y-1">
                  <div v-for="f in p.factures" :key="f.id" class="whitespace-nowrap">
                    <span class="font-mono">{{ f.numero }}</span>
                    <span v-if="f.pivot.montant_affecte" class="text-gray-400">({{ formatPrice(f.pivot.montant_affecte) }})</span>
                  </div>
                </div>
                <span v-else class="text-gray-400">–</span>
              </td>
              <td class="px-4 py-3 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button
                    @click="downloadReceipt(p)"
                    :disabled="receiptLoading === p.id"
                    class="text-xs font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-50"
                    title="Télécharger le reçu de paiement"
                  >
                    {{ receiptLoading === p.id ? '...' : '🧾 Reçu' }}
                  </button>
                  <button v-if="!isCaissier" @click="confirmDelete(p)" class="text-red-600 hover:text-red-800" title="Supprimer">🗑️</button>
                </div>
              </td>
            </tr>
            <tr v-if="paiements.length === 0">
              <td colspan="10" class="px-4 py-12 text-center text-gray-400 text-sm">Aucun paiement</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="meta.total > 0" class="px-4 py-3 border-t border-gray-200 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="text-gray-600"><strong>{{ meta.from }}</strong>–<strong>{{ meta.to }}</strong> sur <strong>{{ meta.total }}</strong></div>
        <div class="flex gap-2">
          <button @click="loadPaiements(meta.current_page - 1)" :disabled="meta.current_page === 1" class="btn-secondary px-3 py-1.5 disabled:opacity-40">←</button>
          <span class="px-3 py-1.5 text-gray-600">{{ meta.current_page }} / {{ meta.last_page }}</span>
          <button @click="loadPaiements(meta.current_page + 1)" :disabled="meta.current_page === meta.last_page" class="btn-secondary px-3 py-1.5 disabled:opacity-40">→</button>
        </div>
      </div>
    </div>

    <AppModal v-model="showDeleteModal" title="Supprimer le paiement" size="sm">
      <p class="text-gray-700">Supprimer le paiement <strong>{{ paiementToDelete.reference }}</strong> </p>
      <p class="text-xs text-gray-500 mt-2">Les factures liées seront recalculées automatiquement.</p>
      <template #footer>
        <button @click="showDeleteModal = false" class="btn-secondary">Annuler</button>
        <button @click="handleDelete" :disabled="deleting" class="btn-danger">
          <span v-if="deleting">...</span><span v-else>Supprimer</span>
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup>
import { usePageReactivation } from '@/composables/usePageReactivation'
import { computed, ref, reactive, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/services/api'
import AppModal from '@/components/InlinePanelModal.vue'
import SortableTh from '@/components/SortableTh.vue'
import { useToast } from '@/composables/useToast'
import { telechargerCSV } from '@/services/exports'
import { ouvrirPDF } from '@/services/pdf'
import { useAuthStore } from '@/stores/auth'
import { useTableSort } from '@/composables/useTableSort'
import { hasAnyRole } from '@/utils/access'

const toast = useToast()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const isCaissier = hasAnyRole(auth.user, 'caissier')
const paiements = ref([])
const { sort, toggleSort, sortIcon, sortedRows } = useTableSort('date', 'desc')
const loading = ref(true)
const etatStats = ref('chargement')
let versionStats = 0
let versionListe = 0
const exportLoading = ref(false)
const stats = reactive({ total: 0, mois: 0, annee: 0 })
const meta = reactive({ current_page: 1, last_page: 1, total: 0, from: 0, to: 0 })
const filters = reactive({ search: '', mode_paiement: '', statut: '', date_from: '', date_to: '', period: '' })

const showDeleteModal = ref(false)
const paiementToDelete = ref(null)
const deleting = ref(false)
const receiptLoading = ref(null)

const sortedPaiements = computed(() => sortedRows(paiements.value, {
  reference: 'reference',
  client: (paiement) => paiement.client?.nom || '',
  date: 'date_paiement',
  montant: (paiement) => parseFloat(paiement.montant || 0),
  affecte: (paiement) => parseFloat(paiement.montant_affecte || 0),
  non_affecte: (paiement) => parseFloat(paiement.montant_non_affecte || 0),
  mode: 'mode_paiement',
  statut: 'statut',
  factures: (paiement) => (paiement.factures || []).map((facture) => facture.numero).join(', '),
}))

let searchTimeout = null
function onSearchInput() {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => loadPaiements(1), 350)
}

function toInputDate(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Efface le périmètre de la carte sans recharger le tableau de bord.
function clearPeriod() {
  Object.assign(filters, { period: '', statut: '', date_from: '', date_to: '' })
  if (route.query.period) router.replace({ path: '/paiements', query: {} })
  loadPaiements(1)
}

function applyPaiementPeriod(period) {
  filters.period = period
  filters.statut = 'valide'
  filters.search = ''
  filters.mode_paiement = ''
  const now = new Date()
  filters.date_to = toInputDate(now)

  if (period === 'mois') {
    filters.date_from = toInputDate(new Date(now.getFullYear(), now.getMonth(), 1))
  } else if (period === 'annee') {
    filters.date_from = toInputDate(new Date(now.getFullYear(), 0, 1))
  } else {
    filters.date_from = ''
  }

  loadPaiements(1)
}

function periodCardClass(period) {
  return filters.period === period ?
     'border-xelltekk-500 bg-xelltekk-50 ring-2 ring-xelltekk-100'
    : 'border-gray-200'
}

async function loadPaiements(page = 1) {
  const version = ++versionListe
  loading.value = true
  try {
    const { data } = await api.get('/paiements', {
      params: {
        page,
        per_page: 25,
        search: filters.search || undefined,
        mode_paiement: filters.mode_paiement || undefined,
        statut: filters.statut || undefined,
        devise: filters.statut === 'valide' && filters.date_to ? 'XOF' : undefined,
        date_from: filters.date_from || undefined,
        date_to: filters.date_to || undefined,
      },
    })
    if (version !== versionListe) return
    if (!Array.isArray(data?.data)) throw new Error('Paiements indisponibles')
    paiements.value = data.data
    Object.assign(meta, { current_page: data.current_page, last_page: data.last_page, total: data.total, from: data.from || 0, to: data.to || 0 })
  } catch {
    if (version !== versionListe) return
    paiements.value = []
    meta.total = 0
    toast.error('Erreur de chargement des paiements')
  } finally {
    if (version === versionListe) loading.value = false
  }
}

async function loadStats() {
  const version = ++versionStats
  etatStats.value = 'chargement'
  try {
    const { data } = await api.get('/paiements-stats')
    if (version !== versionStats) return
    if (data?.total == null) throw new Error('Indicateurs indisponibles')
    Object.assign(stats, data)
    etatStats.value = 'pret'
  } catch {
    if (version === versionStats) etatStats.value = 'erreur'
  }
}

async function exporterCSV() {
  exportLoading.value = true
  try {
    await telechargerCSV('/exports/paiements', {
      mode_paiement: filters.mode_paiement || undefined,
      statut: filters.statut || undefined,
      devise: filters.statut === 'valide' && filters.date_to ? 'XOF' : undefined,
      date_from: filters.date_from || undefined,
      date_to: filters.date_to || undefined,
    }, 'paiements_xelltekk.csv')
    toast.success('Export téléchargé')
  } catch (e) {
    toast.error('Erreur lors de l\'export')
  } finally {
    exportLoading.value = false
  }
}

function openCreate() { router.push({ name: 'paiement-create' }) }
function confirmDelete(p) { paiementToDelete.value = p; showDeleteModal.value = true }

async function downloadReceipt(p) {
  receiptLoading.value = p.id
  try {
    await ouvrirPDF(`/paiements/${p.id}/recu`, `${p.reference}.pdf`)
    toast.success('Reçu téléchargé')
  } catch (err) {
    toast.error('Impossible de télécharger le reçu')
  } finally {
    receiptLoading.value = null
  }
}

async function handleDelete() {
  deleting.value = true
  try {
    await api.delete(`/paiements/${paiementToDelete.value.id}`)
    toast.success('Paiement supprimé')
    showDeleteModal.value = false
    loadPaiements(meta.current_page)
    loadStats()
  } catch (err) { toast.error(err.response.data.message || 'Erreur') }
  finally { deleting.value = false }
}

function formatPrice(n) { return new Intl.NumberFormat('fr-FR').format(Math.round(n || 0))  }
function formatDate(d) { return d ? new Date(String(d).slice(0,10) + 'T12:00:00').toLocaleDateString('fr-FR') : '—' }
function modeLabel(m) {
  return { virement: 'Virement', cheque: 'Chèque', especes: 'Espèces', carte_bancaire: 'CB',
    wave: '🌊 Wave', orange_money: '🟠 OM', free_money: 'Free', mobile_money: 'Mobile',
    compensation: 'Compensation', autre: 'Autre' }[m] || m
}
function modeBadge(m) {
  return { virement: 'bg-blue-100 text-blue-800', cheque: 'bg-purple-100 text-purple-800',
    especes: 'bg-green-100 text-green-800', wave: 'bg-cyan-100 text-cyan-800',
    orange_money: 'bg-orange-100 text-orange-800', free_money: 'bg-indigo-100 text-indigo-800' }[m] || 'bg-gray-100'
}

function statutLabel(s) {
  return { valide: 'Validé', en_attente: 'En attente', rejete: 'Rejeté', annule: 'Annulé' }[s] || s
}

function statutBadge(s) {
  return {
    valide: 'bg-green-100 text-green-800',
    en_attente: 'bg-yellow-100 text-yellow-800',
    rejete: 'bg-red-100 text-red-800',
    annule: 'bg-gray-200 text-gray-700',
  }[s] || 'bg-gray-100 text-gray-700'
}

function applySearchFromRoute(search) {
  if (!search) return
  filters.search = String(search)
  loadPaiements(1)
  router.replace({ path: '/paiements', query: {} })
}

onMounted(() => {
  applySearchFromRoute(route.query.search)
  if (!route.query.search) {
    if (['mois', 'annee'].includes(route.query.period)) applyPaiementPeriod(route.query.period)
    else loadPaiements()
  }
  loadStats()
})

watch(() => route.query.period, period => {
  if (['mois', 'annee'].includes(period)) applyPaiementPeriod(period)
})

watch(() => route.query.search, (search) => {
  applySearchFromRoute(search)
})

usePageReactivation(() => Promise.all([loadPaiements(), loadStats()]))
</script>
