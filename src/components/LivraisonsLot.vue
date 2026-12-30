<template>
  <section ref="panel" class="mb-4 rounded-lg border border-slate-200 bg-white p-3 shadow-sm" aria-label="Livraisons par lot">
    <form class="flex flex-wrap items-center gap-3" @submit.prevent="rechercher(numero)">
      <label for="lot-livre" class="text-sm font-bold text-slate-900">Livraisons par lot</label>
      <input id="lot-livre" v-model="numero" class="input min-w-0 flex-1 sm:max-w-sm" type="search"
             placeholder="Numéro de lot complet" maxlength="100" required @input="effacer" />
      <button type="submit" class="btn-primary text-sm" :disabled="chargement || !numero.trim()">Rechercher</button>
      <button v-if="resultat || erreur || chargement" type="button" class="btn-secondary text-sm sm:ml-auto" @click="fermer">Fermer</button>
    </form>
    <div role="status" aria-live="polite">
      <p v-if="chargement" class="mt-3 text-sm">Recherche des livraisons…</p>
      <p v-else-if="erreur" class="mt-3 text-sm text-red-700">{{ erreur }}</p>
      <template v-else-if="resultat">
        <p v-if="resultat.bons" class="mt-4 text-sm font-semibold text-slate-800">
          Lot {{ resultat.numero }} · {{ resultat.clients }} client{{ resultat.clients > 1 ? 's' : '' }} ·
          {{ resultat.bons }} bon{{ resultat.bons > 1 ? 's' : '' }} de livraison
          <span v-if="totalLot !== null"> · Total livré {{ formatQte(totalLot) }} {{ resultat.livraisons[0].unite }}</span>
        </p>
        <p v-else class="mt-3 text-sm text-slate-600">
          Aucun bon accessible pour le lot « {{ resultat.numero }} ». Vérifiez le numéro complet. Les anciennes sorties sans numéro sont exclues.
        </p>
        <p v-if="resultat.sources.length === 1" class="mt-1 text-xs text-slate-500">
          Recherche limitée aux bons issus des {{ resultat.sources[0] === 'factures' ? 'factures' : 'commandes' }} accessibles.
        </p>
      </template>
    </div>
    <div v-if="resultat?.bons" class="mt-3 overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="bg-slate-50 text-xs text-slate-600">
          <tr>
            <th class="p-3">Date de livraison</th>
            <th class="p-3">Client</th>
            <th class="p-3">Produit</th>
            <th class="p-3 text-right">Qté du lot livrée</th>
            <th class="p-3">Bon de livraison</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="ligne in resultat.livraisons" :key="ligne.bon + '-' + ligne.produit_id">
            <td class="whitespace-nowrap p-3">{{ ligne.date_livraison.split('-').reverse().join('/') }}</td>
            <td class="p-3 font-semibold text-slate-900">{{ ligne.client || 'Client indisponible' }}</td>
            <td class="p-3">{{ ligne.produit }}<small class="block text-slate-500">{{ ligne.code }}</small></td>
            <td class="whitespace-nowrap p-3 text-right font-semibold tabular-nums">{{ formatQte(ligne.quantite) }} {{ ligne.unite }}</td>
            <td class="p-3">
              <button type="button" class="font-semibold text-blue-700 underline disabled:opacity-60"
                      :disabled="!!pdf" @click="ouvrirBon(ligne)">
                {{ ligne.reference }} · {{ pdf === ligne.bon ? 'Préparation…' : 'PDF' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, onBeforeUnmount } from 'vue'
import api from '@/services/api'
import { ouvrirPDF } from '@/services/pdf'
import { useToast } from '@/composables/useToast'

const panel = ref(null)
const numero = ref('')
const resultat = ref(null)
const erreur = ref('')
const chargement = ref(false)
const pdf = ref('')
const toast = useToast()
const formatQte = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format
let requete

// Un fournisseur peut réutiliser le même numéro pour des articles d’unités différentes.
const totalLot = computed(() => {
  const lignes = resultat.value?.livraisons
  if (!lignes?.length || lignes.some(l => l.produit_id !== lignes[0].produit_id)) return null
  return lignes.reduce((total, l) => total + Math.round(l.quantite * 1000), 0) / 1000
})

// Écarte la réponse précédente dès que le numéro change.
function effacer() {
  requete?.abort()
  resultat.value = null
  erreur.value = ''
  chargement.value = false
}

// Referme les résultats et libère la recherche en cours.
function fermer() {
  effacer()
  numero.value = ''
}

// Utilise le numéro saisi ou celui sélectionné dans le stock ou le journal.
async function rechercher(valeur) {
  effacer()
  numero.value = valeur.trim()
  if (!numero.value) return
  panel.value.scrollIntoView({ block: 'nearest' })
  const action = new AbortController()
  requete = action
  chargement.value = true
  try {
    const { data } = await api.get('/stocks/livraisons-lot', { params: { numero: numero.value }, signal: action.signal })
    if (!action.signal.aborted) resultat.value = data
  } catch (e) {
    if (!action.signal.aborted) erreur.value = e.response?.data?.message || 'Recherche impossible. Réessayez.'
  } finally {
    if (!action.signal.aborted) chargement.value = false
  }
}

// Télécharge le bon existant avec les mêmes contrôles que sur sa fiche d’origine.
async function ouvrirBon(ligne) {
  pdf.value = ligne.bon
  const source = ligne.type === 'invoice_delivery' ? 'factures' : 'metier/commandes_clients'
  try {
    await ouvrirPDF(`/${source}/${ligne.source_id}/livraisons/${ligne.bl_id}/pdf`, `${ligne.reference}.pdf`)
  } catch {
    toast.error('Impossible de télécharger ce bon de livraison.')
  } finally {
    pdf.value = ''
  }
}

onBeforeUnmount(effacer)
defineExpose({ rechercher })
</script>
