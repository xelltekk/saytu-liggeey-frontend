<template>
  <details class="panel min-w-0" @toggle="ouvrir">
    <summary class="cursor-pointer font-semibold">Paiements et état mensuel</summary>
    <div class="mt-3 flex flex-wrap items-end gap-2">
      <label>Mois de paie<input v-model="mois" type="month" required class="input" :disabled="busy" @change="charger" /></label>
      <button class="btn-secondary" :disabled="busy || !mois" @click="charger">Actualiser le suivi</button>
      <button v-for="f in ['xlsx','pdf']" :key="f" class="btn-secondary" :disabled="busy || etat?.mois !== mois" @click="exporter(f)">{{ f === 'xlsx' ? 'Exporter en Excel' : 'Exporter en PDF' }}</button>
    </div>
    <p v-if="message" class="mt-2 text-sm" role="status">{{ message }}</p>
    <details v-if="options?.rubriques" class="my-3 rounded border p-3">
      <summary class="cursor-pointer font-semibold">Comptes de paie</summary>
      <form class="mt-3 grid gap-3 md:grid-cols-2" @submit.prevent="enregistrer">
        <label>Journal de paie<select v-model="options.journal_id" class="input" required><option v-for="j in options.journaux" :key="j.id" :value="j.id">{{ j.libelle }}</option></select></label>
        <label v-for="([nom,prefixe],cle) in options.rubriques" :key="cle">{{ nom }}
          <select v-model="options.affectations[cle]" class="input" :required="['brut','net'].includes(cle)">
            <option :value="null">Choisir un compte</option><option v-for="c in options.comptes.filter(c=>cle === 'net' && options.comptes_net ? options.comptes_net.includes(c.id) : String(c.numero).startsWith(prefixe))" :key="c.id" :value="c.id">{{ c.numero }} · {{ c.libelle }}</option>
          </select>
        </label>
        <button class="btn-primary" :disabled="busy">Enregistrer les affectations</button>
      </form>
    </details>
    <template v-if="etat && etat.mois === mois">
      <div class="my-3 flex flex-wrap gap-4 font-semibold">
        <span>Net payé · {{ montant(etat.totaux.paye) }}</span><span>Net à confirmer · {{ montant(etat.totaux.reste) }}</span>
      </div>
      <p class="text-sm">{{ etat.brouillons }} brouillon(s) exclu(s). <span v-if="etat.inconnus">{{ etat.inconnus }} bulletin(s) sans net connu, exclus des montants.</span></p>
      <p v-if="!etat.lignes.length" class="mt-2">Aucun bulletin validé ou remis pour cette période.</p>
      <form v-else @submit.prevent="confirmer">
        <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th>Payer</th><th>Salarié</th><th>Brut</th><th>Retenues</th><th>Charges patronales</th><th>Net</th><th>Bulletin</th><th>Paiement</th></tr></thead><tbody>
          <tr v-for="r in etat.lignes" :key="r.id">
            <td><input v-if="r.paiement !== 'Payé'" v-model="ids" type="checkbox" :aria-label="'Confirmer le paiement de '+r.salarie" :value="r.id" :disabled="busy" /></td>
            <td>{{ r.salarie }}<small class="block">{{ r.matricule }}</small></td>
            <td v-for="k in ['brut','retenues','charges','net']" :key="k">{{ montant(r[k]) }}</td>
            <td>{{ r.etat }}</td><td>{{ r.paiement }} <small v-if="r.date" class="block">{{ r.date }} · {{ r.reference }}</small>
              <small v-if="options?.actif && r.ecriture_reglement_id" class="block">Règlement comptabilisé</small>
              <button v-else-if="options?.rubriques && r.paiement === 'Payé'" class="btn-secondary" type="button" :disabled="busy" @click="rapprocher(r)">Rapprocher une écriture</button>
            </td>
          </tr>
        </tbody></table></div>
        <div v-if="ids.length" class="mt-3 flex flex-wrap items-end gap-2">
          <label>Date du règlement<input v-model="date" type="date" class="input" required :disabled="busy || historique" /></label>
          <label>Référence (facultative)<input v-model.trim="reference" maxlength="120" class="input" :disabled="busy || historique" /></label>
          <label v-if="options?.actif">Compte utilisé<select v-model="source" class="input" required><option value="">Choisir un compte</option><option v-for="s in options.sources" :key="s.id" :value="s.id">{{ s.libelle }}</option></select></label>
          <label v-if="options?.rubriques && ids.length === 1">Écriture déjà saisie<input v-model.trim="piece" class="input" placeholder="Numéro de pièce" maxlength="30" :required="historique" /></label>
          <button v-if="historique" type="button" class="btn-secondary" @click="charger">Annuler le rapprochement</button>
          <button class="btn-primary" :disabled="busy || ids.length > 500">{{ historique ? 'Rapprocher le règlement' : 'Confirmer le paiement ('+ids.length+')' }}</button>
          <span v-if="ids.length > 500">Limitez la sélection à 500 salariés par lot.</span>
        </div>
      </form>
    </template>
  </details>
</template>
<script setup>
import { ref } from 'vue'
import api from '@/services/api'
import { useConfirm } from '@/composables/useConfirm'
const { confirm } = useConfirm()
const mois = ref(new Date().toLocaleDateString('sv-SE').slice(0,7)), etat = ref(null), ids = ref([])
const date = ref(''), reference = ref(''), message = ref(''), busy = ref(false)
const endpoint = '/rh/paie/etat-mensuel'
const options = ref(null), source = ref(''), piece = ref(''), historique = ref(false)
// Reprend les informations du paiement enregistré pour associer sa pièce existante.
function rapprocher(r) {
  ids.value = [r.id]; date.value = r.date; reference.value = r.reference || ''; piece.value = ''; historique.value = true
}
// Sauvegarde les comptes choisis dans le plan de la société.
async function enregistrer() {
  busy.value = true
  try {
    await api.put('/rh/paie/comptes',{journal_id:options.value.journal_id,affectations:options.value.affectations})
    message.value = 'Comptes de paie enregistrés.'
  } catch(e) { message.value = e.response?.data?.message || 'Enregistrement impossible.' }
  finally { busy.value = false }
}
// Formate les montants connus selon la devise de la société.
function montant(v) { return v == null ? '—' : new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(v)+' '+etat.value.devise }
// Charge les données lors de l’ouverture du panneau.
function ouvrir(e) { if (e.target.open && !busy.value) charger() }
// Recharge le mois courant et abandonne l'ancienne sélection.
async function charger() {
  busy.value = true
  message.value = ''
  ids.value = []; etat.value = null; reference.value = ''; date.value = ''
  source.value = ''; piece.value = ''; historique.value = false; options.value = null
  try {
    if (mois.value) {
      options.value = (await api.get('/rh/paie/comptes')).data
      if (options.value.rubriques) options.value.affectations = {...options.value.affectations}
      etat.value = (await api.get(endpoint,{params:{mois:mois.value}})).data
    }
  }
  catch { message.value = 'Impossible de charger le suivi des salaires.' }
  finally { busy.value = false }
}
// Télécharge l'état produit sur le serveur avec les chiffres du mois demandé.
async function exporter(format) {
  if (busy.value) return
  busy.value = true; message.value = ''
  try {
    const { data } = await api.get(endpoint,{params:{mois:mois.value,format},responseType:'blob'})
    const url = URL.createObjectURL(data), lien = document.createElement('a')
    lien.href = url; lien.download = 'etat-paie-'+mois.value+'.'+format; lien.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  } catch { message.value = 'Export impossible. Réessayez.' }
  finally { busy.value = false }
}
// Confirme les paiements déjà effectués puis recharge les totaux.
async function confirmer() {
  if (busy.value || !ids.value.length) return
  busy.value = true
  try {
    if (!await confirm({title:'Enregistrer les paiements effectués',message:'Confirmez le règlement intégral de '+ids.value.length+' salaire(s) le '+date.value+'.',confirmLabel:'Confirmer les paiements'})) return
    await api.post('/rh/paie/paiements-confirmer',{mois:mois.value,ids:ids.value,date_paiement:date.value,reference:reference.value || null,
      [options.value.tresorerie?'tresorerie_id':'journal_id']:source.value || null,piece_existante:ids.value.length===1 ? piece.value || null : null})
    await charger()
    if (etat.value) message.value = 'Paiements confirmés.'
  } catch(e) { message.value = Object.values(e.response?.data?.errors || {}).flat()[0] || e.response?.data?.message || 'Confirmation impossible.' }
  finally { busy.value = false }
}
</script>
