<template>
  <form class="space-y-4" @submit.prevent="saveDepense">
    <p v-if="assisted" role="status" class="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{{ stopReason || 'SAYTU AI · Vérifiez la catégorie, le compte et le statut. Une confirmation sera demandée.' }}</p>
    <div v-if="existingDepense" class="rounded-2xl border border-cyan-200 bg-cyan-50/80 p-4">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="text-xs font-black uppercase tracking-[0.18em] text-cyan-700">Dépense {{ existingDepense.reference }}</p>
          <p class="mt-1 text-sm font-semibold text-slate-600">
            Statut : <span class="font-black text-slate-950">{{ statusLabel(existingDepense.statut) }}</span>
          </p>
        </div>
        <p v-if="existingDepense.validator" class="text-xs font-semibold text-slate-500">
          Traité par {{ existingDepense.validator.name }}
        </p>
      </div>
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Date dépense</label>
        <input v-model="form.date_depense" type="date" class="input" required />
        <p v-if="errors.date_depense" class="mt-1 text-xs text-red-600">{{ errors.date_depense }}</p>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Catégorie</label>
        <select v-model="form.categorie" class="input" required>
          <option v-if="assisted" value="">Choisir la catégorie</option>
          <option v-for="(label, key) in categories" :key="key" :value="key">{{ label }}</option>
        </select>
        <p v-if="errors.categorie" class="mt-1 text-xs text-red-600">{{ errors.categorie }}</p>
      </div>
      <div class="md:col-span-2">
        <label class="block text-sm font-medium text-gray-700 mb-1">Libellé</label>
        <input v-model="form.libelle" class="input" required placeholder="Ex: carburant livraison client" />
        <p v-if="errors.libelle" class="mt-1 text-xs text-red-600">{{ errors.libelle }}</p>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Bénéficiaire / fournisseur</label>
        <input v-model="form.beneficiaire" class="input" placeholder="Nom du bénéficiaire" />
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Montant</label>
        <input v-model.number="form.montant" type="number" min="0" step="1" class="input" required />
        <p v-if="errors.montant" class="mt-1 text-xs text-red-600">{{ errors.montant }}</p>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Mode paiement</label>
        <select v-model="form.mode_paiement" class="input" required @change="selectCompteParDefaut">
          <option value="especes">Espèces</option>
          <option value="virement">Virement</option>
          <option value="cheque">Chèque</option>
          <option value="carte_bancaire">Carte bancaire</option>
          <option value="wave">Wave</option>
          <option value="orange_money">Orange Money</option>
          <option value="free_money">Free Money</option>
          <option value="mobile_money">Mobile money</option>
          <option value="autre">Autre</option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Référence paiement</label>
        <input v-model="form.reference_paiement" class="input" />
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Compte à débiter</label>
        <select v-model="form.tresorerie_compte_id" class="input">
          <option value="">Compte par défaut du mode</option>
          <option v-for="compte in comptesTresorerieFiltres" :key="compte.id" :value="compte.id">
            {{ compte.code }} - {{ compte.libelle }}{{ compte.is_default ? ' (par défaut)' : '' }}
          </option>
        </select>
        <p class="mt-1 text-xs text-gray-500">Banque, caisse principale, Wave, Orange Money, etc.</p>
      </div>
      <div v-if="form.mode_paiement === 'especes' && canValidate">
        <label class="block text-sm font-medium text-gray-700 mb-1">Session caisse POS (optionnel)</label>
        <select v-model="form.caisse_session_id" class="input">
          <option value="">Ne pas impacter une session POS</option>
          <option v-for="session in sessionsOuvertes" :key="session.id" :value="session.id">
            {{ session.reference }} - {{ session.user?.name || 'Utilisateur' }}
          </option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Justificatif</label>
        <input type="file" accept=".jpg,.jpeg,.png,.pdf" class="input" @change="onFileChange" />
        <p v-if="errors.justificatif" class="mt-1 text-xs text-red-600">{{ errors.justificatif }}</p>
      </div>
      <div v-if="canValidate && !isEdit" class="md:col-span-2">
        <label class="inline-flex items-center gap-2 text-sm text-gray-700">
          <input v-model="form.valider_directement" type="checkbox" class="rounded border-gray-300" />
          Valider directement cette dépense
        </label>
      </div>
      <div class="md:col-span-2">
        <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
        <textarea v-model="form.notes" class="input min-h-24"></textarea>
      </div>
    </div>

    <div class="flex justify-end gap-2 border-t pt-4">
      <button type="button" class="btn-secondary" @click="$emit('cancel')">Annuler</button>
      <button
        v-if="canValidate && isEdit && existingDepense?.statut === 'en_attente'"
        type="button"
        class="btn-secondary"
        :disabled="saving || deciding"
        @click="decideDepense('rejeter')"
      >
        Rejeter
      </button>
      <button
        v-if="canValidate && isEdit && existingDepense?.statut === 'en_attente'"
        type="button"
        class="btn-primary"
        :disabled="saving || deciding"
        @click="decideDepense('valider')"
      >
        {{ deciding ? 'Traitement...' : 'Valider' }}
      </button>
      <button type="submit" class="btn-primary" :disabled="saving || deciding || !ready || !!stopReason">{{ saving ? 'Enregistrement...' : (isEdit ? 'Mettre à jour' : 'Enregistrer') }}</button>
    </div>
  </form>
</template>

<script setup>
import { takeAssistantDraft } from '@/components/assistantTransfer'
import { requestConfirmation as appConfirm } from '@/composables/useConfirm'
import { expenseSummary } from '@/components/retailAgent.mjs'
import { useRoute } from 'vue-router'
import { computed, onMounted, reactive, ref } from 'vue'
import api from '@/services/api'
import { useToast } from '@/composables/useToast'
import { useAuthStore } from '@/stores/auth'
import { useNotificationsStore } from '@/stores/notifications'
import { hasAnyRole } from '@/utils/access'

const emit = defineEmits(['saved', 'cancel'])
const props = defineProps({
  depenseId: {
    type: [String, Number],
    default: null,
  },
})

const toast = useToast()
const auth = useAuthStore()
const notifications = useNotificationsStore()
const canValidate = computed(() => hasAnyRole(auth.user, ['admin', 'gerant', 'comptable']))
const isEdit = computed(() => Boolean(props.depenseId))

const categories = ref({})
const sessionsOuvertes = ref([])
const comptesTresorerie = ref([])
const existingDepense = ref(null)
const saving = ref(false)
const deciding = ref(false)
const errors = reactive({})
const form = reactive(defaultForm())
const route = useRoute()
const assisted = route.name === 'depense-create' && !!route.query.assistantDraft
const draft = assisted && takeAssistantDraft('expense')
const stopReason = ref(assisted && !draft ? 'Préparation expirée. Recommencez depuis SAYTU AI.' : '')
const ready = ref(!assisted)
if (draft) {
  form.libelle = draft.term
  form.montant = draft.value
  form.mode_paiement = draft.mode
  form.categorie = ''
}

const comptesTresorerieFiltres = computed(() => {
  const actifs = comptesTresorerie.value.filter((compte) => compte.is_active !== false)
  const memeMode = actifs.filter((compte) => compte.mode_paiement === form.mode_paiement)
  return memeMode.length ? memeMode : actifs
})

function defaultForm() {
  return {
    date_depense: new Date().toISOString().slice(0, 10),
    categorie: 'autre',
    libelle: '',
    beneficiaire: '',
    montant: null,
    mode_paiement: 'especes',
    reference_paiement: '',
    tresorerie_compte_id: '',
    caisse_session_id: '',
    justificatif: null,
    notes: '',
    valider_directement: false,
  }
}

async function loadCategories() {
  const { data } = await api.get('/depenses/categories')
  categories.value = data
}

async function loadComptesTresorerie() {
  try {
    const { data } = await api.get('/tresorerie-comptes', { params: { is_active: 1, per_page: 100 } })
    comptesTresorerie.value = data.data || []
    selectCompteParDefaut()
  } catch (e) {
    comptesTresorerie.value = []
  }
}

async function loadSessionsOuvertes() {
  if (!canValidate.value) return
  try {
    const { data } = await api.get('/caisse/sessions', { params: { statut: 'ouverte', per_page: 100 } })
    sessionsOuvertes.value = data.data || []
  } catch (e) {}
}

async function loadDepense() {
  if (!isEdit.value) return

  try {
    const { data } = await api.get(`/depenses/${props.depenseId}`)
    existingDepense.value = data
    hydrateForm(data)
  } catch (e) {
    toast.error(e.response?.data?.message || 'Dépense introuvable.')
    emit('cancel')
  }
}

function hydrateForm(depense) {
  Object.assign(form, {
    date_depense: dateOnly(depense.date_depense) || new Date().toISOString().slice(0, 10),
    categorie: depense.categorie || 'autre',
    libelle: depense.libelle || '',
    beneficiaire: depense.beneficiaire || '',
    montant: depense.montant !== null && depense.montant !== undefined ? Number(depense.montant) : null,
    mode_paiement: depense.mode_paiement || 'especes',
    reference_paiement: depense.reference_paiement || '',
    tresorerie_compte_id: depense.tresorerie_compte_id || '',
    caisse_session_id: depense.caisse_session_id || '',
    justificatif: null,
    notes: depense.notes || '',
    valider_directement: false,
  })
}

function dateOnly(value) {
  if (!value) return ''
  if (typeof value === 'string') return value.slice(0, 10)
  return new Date(value).toISOString().slice(0, 10)
}

function onFileChange(event) {
  form.justificatif = event.target.files?.[0] || null
}

function selectCompteParDefaut() {
  const compte = comptesTresorerie.value.find((item) => item.mode_paiement === form.mode_paiement && item.is_default)
    || comptesTresorerie.value.find((item) => item.mode_paiement === form.mode_paiement)
  form.tresorerie_compte_id = compte?.id || ''
}

async function saveDepense() {
  if (saving.value || stopReason.value || !ready.value) return
  if (assisted) {
    if (!draft || isEdit.value || !Number.isSafeInteger(form.montant) || form.montant <= 0 ||
        !form.libelle.trim() || !categories.value[form.categorie] || !form.date_depense) {
      return toast.error('Vérifiez le montant, la catégorie, le motif et la date.')
    }
    if (form.mode_paiement !== 'especes') form.caisse_session_id = ''
    if (!canValidate.value) form.valider_directement = false
    const account = comptesTresorerie.value.find(c => c.id === form.tresorerie_compte_id)
    const session = sessionsOuvertes.value.find(s => s.id === form.caisse_session_id)
    const sessionLabel = session?.reference || (auth.user?.role === 'caissier' && form.mode_paiement === 'especes' ? 'Session de caisse active si disponible' : '')
    // Un changement de société ou de formulaire invalide le récapitulatif confirmé.
    const signature = () => JSON.stringify([form, auth.user?.id, auth.user?.societe_id, globalThis.location?.pathname])
    const avant = signature()
    saving.value = true
    try {
      if (!await appConfirm(expenseSummary(form, categories.value[form.categorie],
      account ? account.code + ' · ' + account.libelle : 'Compte par défaut du mode', sessionLabel))) return
      if (avant !== signature() || stopReason.value || !ready.value) return toast.error('La saisie a changé. Vérifiez-la à nouveau.')
    } finally {
      saving.value = false
    }
  }
  let submitted = false
  saving.value = true
  Object.keys(errors).forEach((key) => delete errors[key])
  try {
    const payload = buildPayload()
    const endpoint = isEdit.value ? `/depenses/${props.depenseId}` : '/depenses'
    if (isEdit.value) payload.append('_method', 'PUT')

    submitted = true
    const { data } = await api.post(endpoint, payload, { headers: { 'Content-Type': 'multipart/form-data' } })
    if (assisted) stopReason.value = 'Dépense enregistrée.'
    toast.success(isEdit.value ? 'Dépense mise à jour' : 'Dépense enregistrée')
    notifications.fetchBadges()
    emit('saved', data)
  } catch (err) {
    if (assisted && submitted && !stopReason.value && err?.response?.status !== 422) {
      stopReason.value = 'Résultat incertain. Vérifiez les dépenses avant de recommencer.'
    }
    const data = err?.response?.data || {}
    if (data.errors) {
      Object.entries(data.errors).forEach(([key, value]) => { errors[key] = Array.isArray(value) ? value[0] : value })
    }
    toast.error(data.message || 'Erreur lors de l’enregistrement')
  } finally {
    saving.value = false
  }
}

function buildPayload() {
  const payload = new FormData()
  payload.append('date_depense', form.date_depense)
  payload.append('categorie', form.categorie)
  payload.append('libelle', form.libelle)
  payload.append('montant', form.montant)
  payload.append('mode_paiement', form.mode_paiement)
  if (form.beneficiaire) payload.append('beneficiaire', form.beneficiaire)
  if (form.reference_paiement) payload.append('reference_paiement', form.reference_paiement)
  if (form.tresorerie_compte_id) payload.append('tresorerie_compte_id', form.tresorerie_compte_id)
  if (form.caisse_session_id) payload.append('caisse_session_id', form.caisse_session_id)
  if (form.notes) payload.append('notes', form.notes)
  if (form.justificatif) payload.append('justificatif', form.justificatif)
  if (form.valider_directement && !isEdit.value) payload.append('statut', 'validee')
  return payload
}

async function decideDepense(action) {
  if (!isEdit.value) return

  deciding.value = true
  try {
    const payload = action === 'rejeter' && form.notes ? { notes: form.notes } : {}
    const { data } = await api.post(`/depenses/${props.depenseId}/${action}`, payload)
    toast.success(action === 'valider' ? 'Dépense validée' : 'Dépense rejetée')
    notifications.fetchBadges()
    emit('saved', data)
  } catch (err) {
    toast.error(err.response?.data?.message || 'Action impossible.')
  } finally {
    deciding.value = false
  }
}

function statusLabel(status) {
  return {
    en_attente: 'En attente',
    validee: 'Validée',
    rejetee: 'Rejetée',
    annulee: 'Annulée',
  }[status] || status || '—'
}

onMounted(async () => {
  await Promise.all([
    loadCategories(),
    loadComptesTresorerie(),
    loadSessionsOuvertes(),
  ])
  await loadDepense()
  if (draft) {
    const key = Object.keys(categories.value).find(k => categories.value[k].toLowerCase() === draft.term.toLowerCase())
    form.categorie = key || ''
  }
  ready.value = true
})
</script>
