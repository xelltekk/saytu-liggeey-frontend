<template>
  <section v-if="choisis.length || bilan" class="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3" aria-label="Actions sur la sélection">
    <div class="flex flex-wrap items-center gap-2">
      <strong>{{ choisis.length }} bulletin(s) sélectionné(s)</strong>
      <button v-if="brouillons.length" type="button" class="btn-secondary" :disabled="busy" @click="verifier">Vérifier ({{ brouillons.length }})</button>
      <button v-if="prets.length" type="button" class="btn-primary" :disabled="busy" @click="traiter('valider')">Valider ({{ prets.length }})</button>
      <button v-if="valides.length" type="button" class="btn-primary" :disabled="busy" @click="traiter('remettre')">Remettre ({{ valides.length }})</button>
      <button v-if="choisis.length" type="button" class="btn-secondary" :disabled="busy" @click="$emit('effacer')">Désélectionner</button>
    </div>
    <p v-if="bilan" role="status" class="mt-2 text-sm">{{ bilan }}</p>
    <ul class="mt-2 space-y-1 text-sm" aria-live="polite">
      <li v-for="ligne in resultats" :key="ligne.id"><strong>{{ ligne.nom }}</strong> · {{ ligne.message }}</li>
    </ul>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import api from '@/services/api'
import { useConfirm } from '@/composables/useConfirm'

const props = defineProps({ choisis: Array, busy: Boolean, lignes: Array, actualiser: Function })
const emit = defineEmits(['update:busy', 'effacer'])
const { confirm } = useConfirm()
const controles = ref({})
const resultats = ref([])
const bilan = ref('')
let actif = true
onBeforeUnmount(() => { actif = false })
const brouillons = computed(() => props.choisis.filter(b => b.etat_paie === 'brouillon'))
const valides = computed(() => props.choisis.filter(b => b.etat_paie === 'valide'))
const prets = computed(() => brouillons.value.filter(b => controles.value[b.id]?.revision && !controles.value[b.id].salaire_base_manquant))

// Invalide les révisions après un rechargement et retire celles des bulletins décochés.
watch(() => props.lignes, () => { controles.value = {} })
watch(() => props.choisis.map(b => b.id), ids => {
  for (const id of Object.keys(controles.value)) if (!ids.includes(Number(id))) delete controles.value[id]
  if (!props.busy) { resultats.value = []; bilan.value = '' }
})

// Identifie le salarié et la période dans le compte rendu du lot.
function resultat(b, message) {
  return { id: b.id, nom: [b.employe?.prenom, b.employe?.nom, b.periode].filter(Boolean).join(' '), message }
}

// Présente les contrôles retournés par le serveur pour la révision examinée.
async function verifier() {
  if (props.busy) return
  emit('update:busy', true)
  controles.value = {}
  resultats.value = []
  bilan.value = 'Vérification en cours…'
  try {
    for (const b of [...brouillons.value]) {
      if (!actif) break
      try {
        const { data } = await api.get('/rh/paie/bulletins/'+b.id+'/controles')
        controles.value[b.id] = data
        const notes = ['Net : '+new Intl.NumberFormat('fr-FR').format(data.net_actuel)+' '+data.devise]
        if (data.salaire_base_manquant) notes.push('Bloqué : salaire de base manquant')
        if (data.variation_importante) notes.push('Variation importante depuis le mois précédent ('+data.ecart+' '+data.devise+')')
        if (data.ecart_avances) notes.push('Avances à vérifier : préparation '+data.avance_preparee+', bulletin '+data.avance_bulletin)
        resultats.value.push(resultat(b, notes.join(' · ')))
      } catch (e) { resultats.value.push(resultat(b, e.response?.data?.message || 'Contrôle indisponible. Réessayez.')) }
    }
    bilan.value = prets.value.length+' bulletin(s) prêt(s) à valider.'
  } finally { emit('update:busy', false) }
}

// Confirme une seule opération puis applique à chaque bulletin sa transition autorisée.
async function traiter(action) {
  if (props.busy) return
  const validation = action === 'valider'
  const lot = [...(validation ? prets.value : valides.value)]
  if (!lot.length) return
  emit('update:busy', true)
  try {
    const accord = await confirm({
      title: validation ? 'Valider les bulletins vérifiés' : 'Remettre les bulletins aux salariés',
      message: validation ? 'Confirmez les bases, retenues et montants des '+lot.length+' bulletin(s). Leurs PDF seront figés.'
        : 'Les '+lot.length+' bulletin(s) seront accessibles dans les espaces des salariés concernés, qui recevront une notification.',
      confirmLabel: validation ? 'Valider la sélection' : 'Remettre la sélection',
    })
    if (!accord || !actif) return
    resultats.value = []
    bilan.value = 'Traitement en cours…'
    let succes = 0
    for (const b of lot) {
      if (!actif) break
      try {
        const corps = validation ? { revision: controles.value[b.id].revision } : {}
        await api.put('/rh/paie/bulletins/'+b.id+'/'+action, corps)
        succes++
        resultats.value.push(resultat(b, validation ? 'Validé' : 'Remis'))
      } catch (e) {
        resultats.value.push(resultat(b, e.response?.data?.message || 'Résultat non confirmé. Actualisez la liste.'))
      }
    }
    controles.value = {}
    bilan.value = succes+' sur '+lot.length+(validation ? ' validé(s).' : ' remis.')
    if (!actif) return
    try { await props.actualiser() }
    catch { bilan.value += ' Actualisation impossible. Rechargez la liste.' }
  } finally { emit('update:busy', false) }
}
</script>
