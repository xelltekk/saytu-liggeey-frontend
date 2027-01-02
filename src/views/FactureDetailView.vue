<template>
  <div class="app-surface space-y-4">
    <p v-if="facture?.paiement_historique" role="status" class="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      À vérifier · Montant payé conservé sans détail d’affectation. Contrôlez les justificatifs avant un nouvel encaissement.
    </p>
    <p v-else-if="facture?.solde_a_verifier" role="status" class="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      Solde historique à vérifier. Le reste affiché tient compte des paiements et des avoirs validés.
    </p>
    <div class="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <button type="button" class="app-back-button mb-3 text-sm font-bold text-sky-700 hover:text-sky-900" @click="goBack"><span class="app-back-button__arrow" aria-hidden="true">←</span><span>Retour à la liste</span></button>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-2xl font-black text-slate-950">
              {{ isCreate ? 'Nouvelle facture' : facture?.numero || 'Facture' }}
            </h1>
            <span v-if="facture" class="badge text-xs" :class="statutBadge(commercialStatus(facture))">{{ statutLabel(commercialStatus(facture)) }}</span>
            <span v-if="facture?.type === 'avoir'" class="rounded-full bg-red-50 px-2 py-1 text-xs font-black text-red-700">AVOIR</span>
          </div>
          <p class="mt-1 text-sm text-slate-600">
            <template v-if="isCreate">Saisie en page complète, organisée par onglets.</template>
            <template v-else>
              {{ facture?.client?.nom || 'Client non renseigné' }}
              <span v-if="facture?.client?.email"> · {{ facture.client.email }}</span>
            </template>
          </p>
        </div>

    <div v-if="facture" class="flex flex-wrap gap-2">
          <button type="button" class="btn-secondary" @click="ouvrirPdf">PDF</button>
          <button v-if="!facture.livraison_verrouillee && !facture.leasing_comparison_id" type="button" class="btn-secondary" @click="setTab('saisie')">Modifier</button>
          <RouterLink v-if="facture.leasing_comparison_id" class="btn-secondary" :to="{ name: 'leasing', query: { tab: 'releves', suivi: facture.leasing_comparison_id } }">Relevé et corrections</RouterLink>
          <button
            v-if="canValidateInvoices && facture.type !== 'avoir' && facture.statut === 'brouillon'"
            type="button"
            class="btn-secondary"
            :disabled="actionLoading === 'valider'"
            @click="handleValider"
          >
            Valider
          </button>
          <button
            v-if="canValidateInvoices && facture.type !== 'avoir' && ['brouillon', 'validee'].includes(facture.statut)"
            type="button"
            class="btn-primary"
            :disabled="actionLoading === 'envoyer'"
            @click="handleEnvoyer"
          >
            {{ facture.statut === 'brouillon' ? 'Valider + envoyée' : 'Marquer envoyée' }}
          </button>
          <button
            v-if="canEncaisser"
            type="button"
            class="btn-primary"
            @click="setTab('paiements')"
          >
            Encaisser
          </button>
          <button
            v-if="canRelancer(facture)"
            type="button"
            class="btn-secondary"
            @click="setTab('suivi')"
          >
            Relancer
          </button>
          <button
            v-if="canCreateAvoir"
            type="button"
            class="btn-secondary"
            @click="setTab('avoirs')"
          >
            Créer avoir
          </button>
          <button
            v-if="canCancelInvoice"
            type="button"
            class="btn-secondary text-red-700"
            @click="setTab('avoirs')"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>

    <div v-if="facture" class="sticky top-2 z-20 rounded-2xl border border-sky-200 bg-white/95 p-3 shadow-sm backdrop-blur">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="text-sm">
          <span class="font-black text-slate-950">{{ facture.numero }}</span>
          <span class="mx-2 text-slate-300">•</span>
          <span class="text-slate-600">{{ facture.client?.nom || 'Client non renseigné' }}</span>
          <span class="mx-2 text-slate-300">•</span>
          <span class="font-mono font-black text-orange-700">Reste {{ formatPrice(facture.reste_a_payer) }}</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="rounded-full border border-sky-200 px-3 py-1.5 text-xs font-black text-sky-800 hover:bg-sky-50" @click="ouvrirPdf">PDF</button>
          <button v-if="!facture.livraison_verrouillee && !facture.leasing_comparison_id" type="button" class="rounded-full border border-sky-200 px-3 py-1.5 text-xs font-black text-sky-800 hover:bg-sky-50" @click="setTab('saisie')">Modifier</button>
          <button v-if="canEncaisser" type="button" class="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-black text-white hover:bg-emerald-700" @click="setTab('paiements')">Encaisser</button>
          <button v-if="canRelancer(facture)" type="button" class="rounded-full border border-orange-200 px-3 py-1.5 text-xs font-black text-orange-800 hover:bg-orange-50" @click="setTab('suivi')">Relancer</button>
          <button v-if="canCreateAvoir" type="button" class="rounded-full border border-red-200 px-3 py-1.5 text-xs font-black text-red-700 hover:bg-red-50" @click="setTab('avoirs')">Avoir</button>
          <button v-if="canCancelInvoice" type="button" class="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-50" @click="setTab('avoirs')">Annuler</button>
          <button v-if="canValidateInvoices && facture.type !== 'avoir' && facture.statut === 'brouillon'" type="button" class="rounded-full border border-blue-200 px-3 py-1.5 text-xs font-black text-blue-800 hover:bg-blue-50" :disabled="actionLoading === 'valider'" @click="handleValider">Valider</button>
          <button v-if="canValidateInvoices && facture.type !== 'avoir' && ['brouillon', 'validee'].includes(facture.statut)" type="button" class="rounded-full bg-indigo-600 px-3 py-1.5 text-xs font-black text-white hover:bg-indigo-700" :disabled="actionLoading === 'envoyer'" @click="handleEnvoyer">{{ facture.statut === 'brouillon' ? 'Valider + envoyée' : 'Marquer envoyée' }}</button>
        </div>
      </div>
    </div>

    <section v-if="facture?.livraison_verrouillee" class="rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-cyan-950">
      <p>Facture liée à une commande ou une livraison : ses lignes sont figées. Consultez les livraisons pour connaître les quantités réellement sorties. Un avoir corrige la facturation ; un retour physique se traite séparément.</p>
      <RouterLink v-if="facture.livraison_commande" :to="`/metier/commandes_clients/${facture.livraison_commande.order_id}`" class="mt-2 block font-bold underline">Voir la commande et la livraison {{ facture.livraison_commande.reference }}</RouterLink>
    </section>
    <div class="rounded-2xl border border-sky-200 bg-white shadow-sm">
      <div class="flex flex-wrap gap-1 border-b border-sky-100 px-3 pt-3">
        <button
          v-for="tab in visibleTabs"
          :key="tab.key"
          type="button"
          class="rounded-t-xl px-4 py-2 text-sm font-black transition"
          :class="activeTab === tab.key ? 'bg-sky-100 text-sky-900' : 'text-slate-600 hover:bg-sky-50 hover:text-sky-800'"
          @click="setTab(tab.key)"
        >
          {{ tab.label }}
          <span v-if="tab.count !== null" class="ml-1 rounded-full bg-white/80 px-2 py-0.5 text-xs">{{ tab.count }}</span>
        </button>
      </div>

          <div v-if="facture?.import_dolibarr" class="mb-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-slate-800">
      <strong>Historique Dolibarr</strong> · Référence, dates et montants d’origine conservés.
      <p v-if="Number(facture.montant_credit_impute) > 0" class="mt-1">Crédits historiques imputés : <strong>{{ formatPrice(facture.montant_credit_impute) }}</strong>. Ils sont déduits du reste dû et séparés des encaissements.</p>
      <p v-if="Number(facture.credit_disponible_import) > 0" class="mt-1">Crédit disponible à la date de la sauvegarde : <strong>{{ formatPrice(facture.credit_disponible_import) }}</strong> (à rapprocher avant utilisation).</p>
    </div>
    <div v-if="loading" class="p-10 text-center text-slate-500">Chargement...</div>

      <div v-else class="p-4">
        <InvoiceDeliveriesPanel v-if="activeTab === 'livraisons' && facture" :invoice-id="facture.id" @changed="loadAll" />
        <p v-if="activeTab === 'avoirs' && facture?.stock_mode === 'livraison'" class="mb-4 rounded-xl bg-amber-50 p-4 text-amber-900">Dans ce parcours, un avoir corrige uniquement la facturation. Il ne remet aucun produit en stock. Un retour physique doit être enregistré séparément.</p>
        <section v-if="activeTab === 'fiche' && facture" class="space-y-4">
          <div class="grid grid-cols-1 gap-3 lg:grid-cols-4">
            <div class="rounded-xl border border-sky-100 bg-sky-50 p-4">
              <div class="text-xs font-black uppercase text-sky-700">Total TTC</div>
              <div class="mt-2 text-xl font-black text-slate-950">{{ formatPrice(facture.total_ttc) }}</div>
              <p class="text-xs text-slate-600">{{ facture.devise || 'XOF' }}</p>
            </div>
            <div class="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <div class="text-xs font-black uppercase text-emerald-700">Payé</div>
              <div class="mt-2 text-xl font-black text-slate-950">{{ formatPrice(facture.montant_paye) }}</div>
              <p class="text-xs text-slate-600">{{ pilotage?.analyse_encaissement?.taux_paiement || 0 }}% encaissé</p>
            </div>
            <div class="rounded-xl border border-orange-100 bg-orange-50 p-4">
              <div class="text-xs font-black uppercase text-orange-700">Reste</div>
              <div class="mt-2 text-xl font-black text-slate-950">{{ formatPrice(facture.reste_a_payer) }}</div>
              <p class="text-xs text-slate-600">{{ pilotage?.analyse_encaissement?.jours_retard || 0 }} jour(s) retard</p>
            </div>
            <div class="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
              <div class="text-xs font-black uppercase text-cyan-700">Échéance</div>
              <div class="mt-2 text-xl font-black text-slate-950">{{ formatDate(facture.date_echeance) }}</div>
              <p class="text-xs text-slate-600">{{ facture.commercial?.name || 'Non affectée' }}</p>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <div class="rounded-xl border border-sky-100 bg-white p-4">
              <h2 class="mb-3 font-black text-slate-950">Informations facture</h2>
              <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div><dt class="font-bold text-slate-500">Client</dt><dd class="text-slate-950">{{ facture.client?.nom || '—' }}</dd></div>
                <div><dt class="font-bold text-slate-500">Contact</dt><dd class="text-slate-950">{{ facture.client?.email || facture.client?.telephone || '—' }}</dd></div>
                <div><dt class="font-bold text-slate-500">Date facture</dt><dd class="text-slate-950">{{ formatDate(facture.date_facture) }}</dd></div>
                <div><dt class="font-bold text-slate-500">Réf. client</dt><dd class="text-slate-950">{{ facture.reference_client || '—' }}</dd></div>
                <div class="sm:col-span-2"><dt class="font-bold text-slate-500">Objet</dt><dd class="text-slate-950">{{ facture.objet || '—' }}</dd></div>
                <div class="sm:col-span-2"><dt class="font-bold text-slate-500">Conditions</dt><dd class="whitespace-pre-line text-slate-950">{{ facture.conditions_paiement || '—' }}</dd></div>
              </dl>
            </div>

            <div class="rounded-xl border border-sky-100 bg-white p-4">
              <h2 class="mb-3 font-black text-slate-950">Contrôle avant validation</h2>
              <div v-if="controle?.erreurs?.length || controle?.alertes?.length" class="space-y-2 text-sm">
                <div v-for="item in controle.erreurs" :key="`err-${item}`" class="rounded-lg border border-red-200 bg-red-50 p-2 text-red-800">{{ item }}</div>
                <div v-for="item in controle.alertes" :key="`warn-${item}`" class="rounded-lg border border-yellow-200 bg-yellow-50 p-2 text-yellow-800">{{ item }}</div>
              </div>
              <div v-else class="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
                Facture cohérente.
              </div>
            </div>
          </div>
        </section>

        <section v-else-if="activeTab === 'saisie'" class="space-y-4">
          <div v-if="lastSavedAt" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
            Enregistré à {{ lastSavedAt }}. Vous restez sur cette fiche pour continuer.
          </div>
          <FactureForm
            :key="formKey"
            :facture="facture"
            :client="creatingClient"
            @saved="onSaved"
            @cancel="goBack"
            @dirty-change="formDirty = $event"
          />
        </section>

        <section v-else-if="activeTab === 'lignes' && facture" class="space-y-3">
          <div class="overflow-hidden rounded-xl border border-sky-100">
            <table class="w-full text-sm">
              <thead class="bg-sky-50 text-left text-xs uppercase text-sky-900">
                <tr>
                  <th class="px-3 py-2">Désignation</th>
                  <th class="px-3 py-2 text-right">Qté</th>
                  <th class="px-3 py-2 text-right">P.U. HT</th>
                  <th class="px-3 py-2 text-right">TVA</th>
                  <th class="px-3 py-2 text-right">Total TTC</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-sky-100">
                <tr v-for="ligne in facture.lignes || []" :key="ligne.id">
                  <td class="px-3 py-2">
                    <FormattedDesignation :text="ligne.designation" :html="ligne.designation_html" />
                    <div v-if="ligne.description" class="text-xs text-slate-500">{{ ligne.description }}</div>
                  </td>
                  <td class="px-3 py-2 text-right">{{ formatQte(ligne.quantite) }} {{ ligne.unite }}</td>
                  <td class="px-3 py-2 text-right">{{ formatPrice(ligne.prix_unitaire_ht) }}</td>
                  <td class="px-3 py-2 text-right">{{ ligne.taux_tva || 0 }}%</td>
                  <td class="px-3 py-2 text-right font-black">{{ formatPrice(ligne.total_ttc) }}</td>
                </tr>
                <tr v-if="!facture.lignes?.length">
                  <td colspan="5" class="px-3 py-8 text-center text-slate-400">Aucune ligne</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button v-if="!facture.livraison_verrouillee && !facture.leasing_comparison_id" type="button" class="btn-secondary" @click="setTab('saisie')">Modifier les lignes</button>
        </section>

        <section v-else-if="activeTab === 'paiements' && facture" class="grid grid-cols-1 gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <div class="rounded-xl border border-sky-100 bg-sky-50 p-4">
            <h2 class="mb-3 font-black text-slate-950">Encaisser depuis la facture</h2>
            <div class="mb-3 rounded-xl border border-white/80 bg-white/80 p-3">
              <div class="flex items-center justify-between text-sm">
                <span class="font-bold text-slate-600">Reste à solder</span>
                <span class="font-mono text-lg font-black text-orange-700">{{ formatPrice(facture.reste_a_payer) }}</span>
              </div>
              <button v-if="canEncaisser" type="button" class="mt-2 text-xs font-black text-emerald-700 hover:text-emerald-900" @click="fillRemainingAmount">Solder le reste automatiquement</button>
            </div>
            <div v-if="!canEncaisser" class="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
              La facture doit être validée/envoyée et non soldée pour être encaissée.
            </div>
            <div v-else-if="paymentStop" role="status" class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{{ paymentStop }}</div>
            <form v-else class="space-y-3" @submit.prevent="handleEncaisser">
              <p v-if="fromAgent" class="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">SAYTU AI Agent · Vérifiez ce paiement déjà reçu. Une confirmation sera demandée avant son enregistrement.</p>
              <div class="grid grid-cols-3 gap-2 text-sm">
                <div class="rounded-lg bg-white p-3"><div class="text-[10px] font-black uppercase text-sky-700">Total</div><div class="font-black">{{ formatPrice(facture.total_ttc) }}</div></div>
                <div class="rounded-lg bg-white p-3"><div class="text-[10px] font-black uppercase text-emerald-700">Payé</div><div class="font-black">{{ formatPrice(facture.montant_paye) }}</div></div>
                <div class="rounded-lg bg-white p-3"><div class="text-[10px] font-black uppercase text-orange-700">Reste</div><div class="font-black">{{ formatPrice(facture.reste_a_payer) }}</div></div>
              </div>
              <label class="block text-sm font-bold text-slate-700">
                Montant encaissé
                <input v-model.number="encaissementForm.montant" type="number" min="0.01" step="0.01" class="input mt-1" required />
              </label>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label class="block text-sm font-bold text-slate-700">
                  Mode
                  <select v-model="encaissementForm.mode_paiement" class="input mt-1">
                    <option value="especes">Espèces</option>
                    <option value="virement">Virement</option>
                    <option value="cheque">Chèque</option>
                    <option value="wave">Wave</option>
                    <option value="orange_money">Orange Money</option>
                    <option value="free_money">Free Money</option>
                    <option value="carte_bancaire">Carte bancaire</option>
                    <option v-if="!fromAgent" value="compensation">Compensation</option>
                    <option v-if="!fromAgent" value="autre">Autre</option>
                  </select>
                </label>
                <label class="block text-sm font-bold text-slate-700">
                  Date
                  <input v-model="encaissementForm.date_paiement" type="date" class="input mt-1" />
                </label>
              </div>
              <input v-model="encaissementForm.reference_paiement" type="text" class="input" placeholder="Référence paiement" />
              <textarea v-model="encaissementForm.notes" rows="2" class="input" placeholder="Notes internes"></textarea>
              <button type="submit" class="btn-primary" :disabled="encaissementLoading">
                {{ encaissementLoading ? 'Enregistrement...' : fromAgent ? 'Vérifier et confirmer' : 'Enregistrer paiement' }}
              </button>
            </form>
          </div>

          <div class="rounded-xl border border-sky-100 bg-white p-4">
            <h2 class="mb-3 font-black text-slate-950">Paiements enregistrés</h2>
              <div v-if="pilotage?.paiements?.length" class="space-y-2">
              <div v-for="paiement in pilotage.paiements" :key="paiement.id" class="rounded-lg bg-slate-50 p-3 text-sm">
                <div class="flex items-center justify-between gap-3">
                  <div class="font-black text-slate-950">{{ paiement.reference }}</div>
                  <div class="font-mono font-black text-emerald-700">{{ formatPrice(paiement.montant) }}</div>
                </div>
                <div class="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <div class="text-xs text-slate-500">{{ formatDate(paiement.date_paiement) }} · {{ modePaiementLabel(paiement.mode_paiement) }}</div>
                  <button type="button" class="text-xs font-black text-sky-700 hover:text-sky-900" @click="ouvrirRecuPaiement(paiement)">Reçu PDF</button>
                </div>
              </div>
            </div>
            <p v-else class="text-sm text-slate-500">Aucun paiement enregistré.</p>
          </div>
        </section>

        <section v-else-if="activeTab === 'suivi' && facture" class="grid grid-cols-1 gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <div class="rounded-xl border border-sky-100 bg-sky-50 p-4">
            <h2 class="mb-3 font-black text-slate-950">Relance client</h2>
            <p class="mb-3 text-sm text-slate-600">{{ pilotage?.relance_auto?.message || 'Aucune recommandation.' }}</p>
            <div class="flex flex-wrap gap-2">
              <EmailActionButtons
                v-if="canRelancer(facture)"
                :draft="relanceFactureEmailDraft(facture)"
                :filename="`relance-facture-${facture.numero || facture.id}`"
                dialog
                compact
              />
              <button type="button" class="btn-secondary" :disabled="tracingRelance || !canRelancer(facture)" @click="handleTracerRelance">
                Tracer relance
              </button>
            </div>
          </div>
          <div class="rounded-xl border border-sky-100 bg-white p-4">
            <h2 class="mb-3 font-black text-slate-950">Historique relances</h2>
            <div v-if="pilotage?.recouvrements?.length" class="space-y-2">
              <div v-for="suivi in pilotage.recouvrements" :key="suivi.id" class="rounded-lg bg-slate-50 p-3 text-sm">
                <div class="font-black text-slate-950">{{ actionLabel(suivi.type_action) }}</div>
                <div class="text-xs text-slate-500">{{ formatDateTime(suivi.date_action) }} · {{ suivi.user?.name || '—' }}</div>
                <p v-if="suivi.commentaire" class="mt-1 text-slate-600">{{ suivi.commentaire }}</p>
              </div>
            </div>
            <p v-else class="text-sm text-slate-500">Aucune relance tracée.</p>
          </div>
        </section>

        <section v-else-if="activeTab === 'avoirs' && facture" class="space-y-4">
          <div class="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div class="rounded-xl border border-red-100 bg-red-50 p-4">
              <div class="text-xs font-black uppercase text-red-700">Situation avoir</div>
              <div class="mt-2 text-lg font-black text-slate-950">{{ facture.avoir_resume?.libelle || statutLabel(commercialStatus(facture)) }}</div>
              <p class="mt-1 text-sm text-slate-600">Avoirs : {{ formatPrice(facture.avoir_resume?.total_avoirs || 0) }}</p>
            </div>
            <div class="rounded-xl border border-orange-100 bg-orange-50 p-4">
              <div class="text-xs font-black uppercase text-orange-700">Reste à avoiriser</div>
              <div class="mt-2 text-lg font-black text-slate-950">{{ formatPrice(facture.avoir_resume?.reste_a_avoiriser || 0) }}</div>
              <p class="mt-1 text-sm text-slate-600">{{ facture.avoir_resume?.taux_avoir || 0 }}% couvert par avoir</p>
            </div>
            <div class="rounded-xl border border-sky-100 bg-sky-50 p-4">
              <div class="text-xs font-black uppercase text-sky-700">Document lié</div>
              <button
                v-if="facture.type === 'avoir' && facture.avoir_resume?.facture_origine"
                type="button"
                class="mt-2 font-mono text-sm font-black text-sky-800 hover:underline"
                @click="openLinkedFacture(facture.avoir_resume.facture_origine)"
              >
                {{ facture.avoir_resume.facture_origine.numero }}
              </button>
              <p v-else class="mt-2 text-sm text-slate-600">{{ facture.avoir_resume?.avoirs_count || 0 }} avoir(s) lié(s)</p>
            </div>
          </div>

          <div v-if="facture.type === 'avoir'" class="rounded-xl border border-sky-100 bg-white p-4">
            <h2 class="mb-2 font-black text-slate-950">Cet avoir est lié à une facture d’origine</h2>
            <p class="text-sm text-slate-600">
              Les quantités de cet avoir ont déjà été remises en stock à la validation de l’avoir.
            </p>
            <div v-if="facture.avoir_resume?.facture_origine" class="mt-3 flex flex-wrap gap-2">
              <button type="button" class="btn-secondary" @click="openLinkedFacture(facture.avoir_resume.facture_origine)">Ouvrir la facture d’origine</button>
              <button type="button" class="btn-primary" @click="ouvrirPdf">PDF avoir</button>
            </div>
          </div>

          <div v-else class="grid grid-cols-1 gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <div class="rounded-xl border border-sky-100 bg-white p-4">
              <h2 class="mb-2 font-black text-slate-950">Créer un avoir</h2>
              <p class="mb-4 text-sm text-slate-600">
                L’avoir est créé, validé automatiquement, lié à cette facture et remet les produits stockés en stock.
              </p>

              <div v-if="!canCreateAvoir" class="rounded-xl border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
                Aucun avoir disponible : la facture est peut-être brouillon, annulée ou déjà totalement avoirisée.
              </div>

              <form v-else class="space-y-4" @submit.prevent="handleCreerAvoir">
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label class="cursor-pointer rounded-xl border p-3" :class="avoirForm.type_avoir === 'total' ? 'border-red-300 bg-red-50' : 'border-sky-100 bg-sky-50'">
                    <input v-model="avoirForm.type_avoir" type="radio" value="total" class="mr-2" />
                    <span class="font-black text-slate-950">Avoir total</span>
                    <span class="mt-1 block text-xs text-slate-600">Crée l’avoir sur tout ce qui reste à avoiriser.</span>
                  </label>
                  <label class="cursor-pointer rounded-xl border p-3" :class="avoirForm.type_avoir === 'partiel' ? 'border-red-300 bg-red-50' : 'border-sky-100 bg-sky-50'">
                    <input v-model="avoirForm.type_avoir" type="radio" value="partiel" class="mr-2" />
                    <span class="font-black text-slate-950">Avoir partiel</span>
                    <span class="mt-1 block text-xs text-slate-600">Sélectionne seulement certaines lignes/quantités.</span>
                  </label>
                </div>

                <label class="block text-sm font-bold text-slate-700">
                  Motif de l’avoir <span class="text-red-500">*</span>
                  <input v-model="avoirForm.motif" type="text" class="input mt-1" placeholder="Ex : retour client, erreur de facturation..." required />
                </label>

                <div v-if="avoirForm.type_avoir === 'partiel'" class="overflow-hidden rounded-xl border border-sky-100">
                  <div class="bg-sky-50 px-3 py-2 text-xs font-black uppercase text-sky-900">Lignes à avoiriser</div>
                  <div class="divide-y divide-sky-100">
                    <div v-for="ligne in lignesAvoirisables" :key="ligne.id" class="grid grid-cols-1 gap-3 p-3 sm:grid-cols-[auto_1fr_120px] sm:items-center">
                      <input type="checkbox" :checked="Boolean(lignesAvoirPartiel[ligne.id])" class="h-4 w-4" @change="toggleLigneAvoir(ligne)" />
                      <div>
                        <FormattedDesignation :text="ligne.designation" :html="ligne.designation_html" />
                        <div class="text-xs text-slate-500">
                          Facturée {{ formatQte(ligne.quantite) }} · déjà avoirisée {{ formatQte(ligne.quantite_avoirisee || 0) }} · reste {{ formatQte(quantiteRestanteAvoir(ligne)) }}
                        </div>
                      </div>
                      <input
                        v-if="lignesAvoirPartiel[ligne.id]"
                        v-model.number="lignesAvoirPartiel[ligne.id]"
                        type="number"
                        min="0.001"
                        step="0.001"
                        :max="quantiteRestanteAvoir(ligne)"
                        class="input text-right"
                      />
                    </div>
                  </div>
                </div>

                <button type="submit" class="btn-danger" :disabled="creatingAvoir || !canSubmitAvoir">
                  {{ creatingAvoir ? 'Création...' : 'Créer l’avoir' }}
                </button>
              </form>
            </div>

            <div class="space-y-4">
              <div class="rounded-xl border border-sky-100 bg-white p-4">
                <h2 class="mb-3 font-black text-slate-950">Avoirs existants</h2>
                <div v-if="facture.avoir_resume?.avoirs?.length" class="space-y-2">
                  <div v-for="avoir in facture.avoir_resume.avoirs" :key="avoir.id" class="rounded-lg border border-red-100 bg-red-50 p-3 text-sm">
                    <div class="flex items-center justify-between gap-2">
                      <button type="button" class="font-mono font-black text-red-800 hover:underline" @click="openLinkedFacture(avoir)">{{ avoir.numero }}</button>
                      <span class="font-mono font-black text-slate-950">{{ formatPrice(avoir.montant_abs) }}</span>
                    </div>
                    <div class="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>{{ typeAvoirLabel(avoir.type_avoir) }} · {{ formatDate(avoir.date_facture) }}</span>
                      <button type="button" class="font-black text-sky-700 hover:text-sky-900" @click="ouvrirDocumentLie(avoir)">PDF</button>
                    </div>
                  </div>
                </div>
                <p v-else class="text-sm text-slate-500">Aucun avoir créé.</p>
              </div>

              <div class="rounded-xl border border-red-100 bg-red-50 p-4">
                <h2 class="mb-2 font-black text-red-950">Annuler la facture</h2>
                <p class="mb-3 text-sm text-red-900">
                  À utiliser seulement avant paiement. L’annulation remet le stock sorti en stock et garde une trace avec motif.
                </p>
                <div v-if="!canCancelInvoice" class="rounded-lg border border-red-200 bg-white/70 p-3 text-sm text-red-900">
                  Annulation indisponible : facture déjà payée, annulée ou avec paiement lié. Utilise plutôt un avoir.
                </div>
                <form v-else class="space-y-3" @submit.prevent="handleAnnuler">
                  <textarea v-model="annulationForm.motif" rows="3" class="input" placeholder="Motif obligatoire d’annulation..." required></textarea>
                  <button type="submit" class="btn-danger" :disabled="annulationLoading || annulationForm.motif.trim().length < 3">
                    {{ annulationLoading ? 'Annulation...' : 'Annuler la facture' }}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        <section v-else-if="activeTab === 'historique' && facture" class="space-y-2">
          <div v-if="pilotage?.historique?.length" class="space-y-2">
            <div v-for="(item, index) in pilotage.historique" :key="`${item.type}-${index}`" class="rounded-xl border border-sky-100 bg-white p-3 text-sm">
              <div class="font-black text-slate-950">{{ item.titre }}</div>
              <div class="text-xs text-slate-500">{{ formatDateTime(item.date) }} · {{ item.utilisateur || 'Système' }}</div>
              <p v-if="item.detail" class="mt-1 text-slate-600">{{ item.detail }}</p>
            </div>
          </div>
          <p v-else class="text-sm text-slate-500">Aucun historique disponible.</p>
        </section>

        <section v-else-if="activeTab === 'documents' && facture" class="space-y-3">
          <div class="rounded-xl border border-sky-100 bg-sky-50 p-4">
            <h2 class="mb-2 font-black text-slate-950">Documents facture</h2>
            <p class="mb-3 text-sm text-slate-600">PDF, reçu et documents associés à cette facture.</p>
            <button type="button" class="btn-primary" @click="ouvrirPdf">Ouvrir PDF facture</button>
          </div>

          <div v-if="facture.documents_lies?.facture_origine || facture.documents_lies?.avoirs?.length" class="rounded-xl border border-sky-100 bg-white p-4">
            <h2 class="mb-3 font-black text-slate-950">Documents liés</h2>
            <div class="space-y-2 text-sm">
              <div v-if="facture.documents_lies?.facture_origine" class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sky-50 p-3">
                <div>
                  <div class="font-black text-slate-950">Facture d’origine {{ facture.documents_lies.facture_origine.numero }}</div>
                  <div class="text-xs text-slate-500">{{ formatDate(facture.documents_lies.facture_origine.date_facture) }}</div>
                </div>
                <div class="flex gap-2">
                  <button type="button" class="text-xs font-black text-sky-700 hover:text-sky-900" @click="openLinkedFacture(facture.documents_lies.facture_origine)">Ouvrir</button>
                  <button type="button" class="text-xs font-black text-sky-700 hover:text-sky-900" @click="ouvrirDocumentLie(facture.documents_lies.facture_origine)">PDF</button>
                </div>
              </div>
              <div v-for="avoir in facture.documents_lies?.avoirs || []" :key="avoir.id" class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 p-3">
                <div>
                  <div class="font-black text-red-900">Avoir {{ avoir.numero }}</div>
                  <div class="text-xs text-slate-500">{{ typeAvoirLabel(avoir.type_avoir) }} · {{ formatDate(avoir.date_facture) }}</div>
                </div>
                <div class="flex gap-2">
                  <button type="button" class="text-xs font-black text-sky-700 hover:text-sky-900" @click="openLinkedFacture(avoir)">Ouvrir</button>
                  <button type="button" class="text-xs font-black text-sky-700 hover:text-sky-900" @click="ouvrirDocumentLie(avoir)">PDF</button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useCreationReturn } from '@/composables/useCreationReturn'
const returnAfterCreation = useCreationReturn()
import FormattedDesignation from "@/components/FormattedDesignation.vue"
import { requestConfirmation as appConfirm } from '@/composables/useConfirm'
import InvoiceDeliveriesPanel from '@/components/InvoiceDeliveriesPanel.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import api from '@/services/api'
import { ouvrirPDF } from '@/services/pdf'
import FactureForm from '@/components/FactureForm.vue'
import EmailActionButtons from '@/components/EmailActionButtons.vue'
import { useToast } from '@/composables/useToast'
import { useAuthStore } from '@/stores/auth'
import { useModulesStore } from '@/stores/modules'
import { moduleContributionIsAvailable } from '@/module-system/moduleContributions.mjs'
import { buildEmailDraft } from '@/utils/emailComposer'
import { hasAnyRole } from '@/utils/access'

import { takeAssistantDraft } from '@/components/assistantTransfer'
import { paymentDraft, sameInvoice, paymentSummary } from '@/components/agentEdits.mjs'

const route = useRoute()
const agentToken = route.query.assistantDraft
const fromAgent = route.name === 'facture-detail' && agentToken != null
const agentPayment = fromAgent && takeAssistantDraft('payment')
const paymentStop = ref('')
let agentFilled = false
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const facture = ref(null)
const pilotage = ref(null)
const creatingClient = ref(null)
const loading = ref(false)
const activeTab = ref('fiche')
const formDirty = ref(false)
const actionLoading = ref('')
const encaissementLoading = ref(false)
const tracingRelance = ref(false)
const lastSavedAt = ref('')

const encaissementForm = reactive({
  montant: null,
  mode_paiement: 'especes',
  date_paiement: new Date().toISOString().slice(0, 10),
  reference_paiement: '',
  notes: '',
})

const avoirForm = reactive({
  type_avoir: 'total',
  motif: '',
})
const lignesAvoirPartiel = reactive({})
const creatingAvoir = ref(false)
const annulationForm = reactive({ motif: '' })
const annulationLoading = ref(false)

const isCreate = computed(() => route.name === 'facture-create')
const isInvoiceDetailRoute = computed(() => ['facture-create', 'facture-detail'].includes(route.name))
const formKey = computed(() => isCreate.value
  ? `new-${creatingClient.value?.id || 'none'}`
  : `facture-${facture.value?.id || route.params.id || 'loading'}`)
const modules = useModulesStore()
const canManagePayments = computed(() => hasAnyRole(auth.user, ['admin', 'gerant', 'comptable'])
  && moduleContributionIsAvailable(modules.context, { moduleKey: 'paiements', permission: 'paiements.create' }, auth.user))
const canValidateInvoices = computed(() => hasAnyRole(auth.user, ['admin', 'gerant', 'commercial']))
const controle = computed(() => facture.value?.validation_controle || pilotage.value?.validation_controle || null)
const canEncaisser = computed(() => facture.value
  && canManagePayments.value
  && !facture.value.paiement_historique
  && facture.value.type === 'standard'
  && !['brouillon', 'annulee'].includes(facture.value.statut)
  && parseFloat(facture.value.reste_a_payer || 0) > 0)
const lignesAvoirisables = computed(() => (facture.value?.lignes || []).filter(ligne => quantiteRestanteAvoir(ligne) > 0.0001))
const canCreateAvoir = computed(() => facture.value
  && canValidateInvoices.value
  && facture.value.type !== 'avoir'
  && !['brouillon', 'annulee'].includes(facture.value.statut)
  && parseFloat(facture.value.avoir_resume?.reste_a_avoiriser ?? facture.value.total_ttc ?? 0) > 0.01
  && lignesAvoirisables.value.length > 0)
const canCancelInvoice = computed(() => facture.value
  && !facture.value.livraison_verrouillee
  && canValidateInvoices.value
  && !['payee', 'annulee'].includes(facture.value.statut)
  && parseFloat(facture.value.montant_paye || 0) <= 0.01
  && !(pilotage.value?.paiements || []).length)
const canSubmitAvoir = computed(() => {
  if (!avoirForm.motif || avoirForm.motif.trim().length < 3) return false
  if (avoirForm.type_avoir === 'total') return canCreateAvoir.value
  return Object.entries(lignesAvoirPartiel).some(([id, qte]) => qte > 0 && qte <= quantiteRestanteAvoirById(id))
})

const tabs = computed(() => [
  { key: 'fiche', label: 'Fiche', count: null, create: false },
  { key: 'saisie', label: isCreate.value ? 'Saisie facture' : 'Modifier / lignes', count: null, create: true },
  { key: 'lignes', label: 'Lignes', count: facture.value?.lignes?.length ?? 0, create: false },
  { key: 'livraisons', label: 'Livrer / Générer le BL', count: null, create: false },
  { key: 'paiements', label: 'Paiements', count: pilotage.value?.paiements?.length ?? 0, create: false },
  { key: 'suivi', label: 'Relances / suivi', count: pilotage.value?.recouvrements?.length ?? 0, create: false },
  { key: 'avoirs', label: 'Avoirs / annulation', count: facture.value?.avoir_resume?.avoirs_count ?? facture.value?.documents_lies?.avoirs?.length ?? 0, create: false },
  { key: 'historique', label: 'Historique', count: pilotage.value?.historique?.length ?? 0, create: false },
  { key: 'documents', label: 'Documents PDF', count: null, create: false },
])
const visibleTabs = computed(() => tabs.value.filter(tab => (tab.create || !isCreate.value) && !(tab.key === 'saisie' && (facture.value?.livraison_verrouillee || facture.value?.leasing_comparison_id))))

function routeTab() {
  const tab = typeof route.query.tab === 'string' ? route.query.tab : ''
  if (visibleTabs.value.some(t => t.key === tab)) return tab
  return isCreate.value ? 'saisie' : 'fiche'
}

function setTab(tab) {
  if (tab === 'saisie' && (facture.value?.livraison_verrouillee || facture.value?.leasing_comparison_id)) tab = 'fiche'
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } })
  if (tab === 'paiements') resetEncaissementForm()
  if (tab === 'avoirs') {
    resetAvoirForm()
    resetAnnulationForm()
  }
}

async function loadAll() {
  if (!isInvoiceDetailRoute.value) return

  if (isCreate.value) {
    facture.value = null
    pilotage.value = null
    await loadCreatingClient()
    activeTab.value = 'saisie'
    return
  }

  loading.value = true
  try {
    const id = route.params.id
    if (!id) return

    const [factureResp, pilotageResp] = await Promise.all([
      api.get(`/factures/${id}`),
      api.get(`/factures/${id}/pilotage`),
    ])
    facture.value = factureResp.data
    pilotage.value = pilotageResp.data
    resetEncaissementForm()
    resetAvoirForm()
    resetAnnulationForm()
    activeTab.value = routeTab()
  } catch (err) {
    toast.error(err.response?.data?.message || 'Facture introuvable')
    router.push('/factures')
  } finally {
    loading.value = false
  }
}

async function loadCreatingClient() {
  creatingClient.value = null
  const clientId = route.query.client_id
  if (!clientId) return
  try {
    const { data } = await api.get(`/clients/${parseInt(clientId)}`)
    creatingClient.value = data
  } catch (e) {
    toast.error('Client introuvable')
  }
}

function resetEncaissementForm() {
  if (fromAgent) {
    if (paymentStop.value) return
    if (!agentPayment || !sameInvoice(agentPayment, facture.value)) {
      paymentStop.value = 'Préparation expirée ou facture modifiée. Reprenez depuis SAYTU AI.'
    } else if (!agentFilled) {
      encaissementForm.montant = agentPayment.value
      encaissementForm.mode_paiement = agentPayment.mode
      agentFilled = true
    }
    return
  }
  encaissementForm.montant = Math.max(parseFloat(facture.value?.reste_a_payer || 0), 0)
  encaissementForm.mode_paiement = 'especes'
  encaissementForm.date_paiement = new Date().toISOString().slice(0, 10)
  encaissementForm.reference_paiement = ''
  encaissementForm.notes = ''
}

function resetAvoirForm() {
  avoirForm.type_avoir = 'total'
  avoirForm.motif = ''
  Object.keys(lignesAvoirPartiel).forEach(key => delete lignesAvoirPartiel[key])
}

function resetAnnulationForm() {
  annulationForm.motif = ''
}

async function onSaved(saved) {
  formDirty.value = false
  if (isCreate.value && saved?.id) {
    await returnAfterCreation({ name: 'factures' })
    return
  }
  await loadAll()
  activeTab.value = 'saisie'
  lastSavedAt.value = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

async function handleValider() {
  if (!facture.value) return
  actionLoading.value = 'valider'
  try {
    await api.post(`/factures/${facture.value.id}/valider`)
    toast.success(`Facture ${facture.value.numero} validée`)
    await loadAll()
  } catch (err) {
    toastError(err, 'Erreur lors de la validation')
  } finally {
    actionLoading.value = ''
  }
}

async function handleEnvoyer() {
  if (!facture.value) return
  actionLoading.value = 'envoyer'
  try {
    const { data } = await api.post(`/factures/${facture.value.id}/envoyer`)
    toast.success(data.message || 'Facture marquée envoyée')
    await loadAll()
  } catch (err) {
    toastError(err, 'Erreur lors du changement de statut')
  } finally {
    actionLoading.value = ''
  }
}

async function handleEncaisser() {
  if (!canEncaisser.value || encaissementLoading.value || paymentStop.value) return
  const id = facture.value.id
  encaissementLoading.value = true
  let submitted = false
  try {
    const body = {
      montant: encaissementForm.montant,
      mode_paiement: encaissementForm.mode_paiement,
      date_paiement: encaissementForm.date_paiement || undefined,
      reference_paiement: encaissementForm.reference_paiement || undefined,
      notes: encaissementForm.notes || undefined,
    }
    if (fromAgent) {
      const { data: fresh } = await api.get(`/factures/${id}`)
      if (!canEncaisser.value || activeTab.value !== 'paiements' || route.name !== 'facture-detail' ||
          route.query.assistantDraft !== agentToken || String(route.params.id) !== String(id)) return
      if (!agentPayment || !sameInvoice(agentPayment, fresh)) {
        paymentStop.value = 'Facture ou solde modifié. Vérifiez les paiements et recommencez la préparation.'
        return
      }
      const draft = paymentDraft(fresh, body.montant, body.mode_paiement)
      if (!draft || !body.date_paiement) return toast.error('Vérifiez le montant, la date et le mode de paiement.')
      if (Object.keys(encaissementForm).some(key => (encaissementForm[key] ?? '') !== (body[key] ?? ''))) {
        return toast.error('La saisie a changé. Vérifiez à nouveau.')
      }
      if (!await appConfirm(paymentSummary(draft, body.date_paiement, body.reference_paiement))) return
      if (route.query.assistantDraft !== agentToken || String(route.params.id) !== String(id)
        || !canEncaisser.value || activeTab.value !== 'paiements' || route.name !== 'facture-detail'
        || Object.keys(encaissementForm).some(key => (encaissementForm[key] ?? '') !== (body[key] ?? ''))) {
        return toast.error('La saisie a changé. Vérifiez à nouveau.')
      }
    }
    submitted = true
    const { data } = await api.post(`/factures/${id}/encaisser`, body)
    if (fromAgent) paymentStop.value = 'Paiement enregistré. Cette préparation est terminée.'
    toast.success(data.message || 'Paiement enregistré')
    await loadAll()
    activeTab.value = 'paiements'
  } catch (err) {
    if (fromAgent && submitted && !paymentStop.value) {
      paymentStop.value = 'Enregistrement non confirmé. Vérifiez l’historique des paiements avant de recommencer.'
    }
    toastError(err, 'Erreur lors de l’encaissement')
  } finally {
    encaissementLoading.value = false
  }
}

function fillRemainingAmount() {
  encaissementForm.montant = Math.max(parseFloat(facture.value?.reste_a_payer || 0), 0)
}

async function handleTracerRelance() {
  if (!facture.value) return
  tracingRelance.value = true
  try {
    const { data } = await api.post(`/recouvrement/factures/${facture.value.id}/suivis`, {
      statut: 'relance',
      type_action: 'relance_email',
      commentaire: `Relance préparée pour la facture ${facture.value.numero}.`,
      prochain_rappel: pilotage.value?.relance_auto?.prochain_rappel_suggere || undefined,
    })
    toast.success(data.message || 'Relance tracée')
    await loadAll()
    activeTab.value = 'suivi'
  } catch (err) {
    toastError(err, 'Erreur lors du traçage de la relance')
  } finally {
    tracingRelance.value = false
  }
}

async function ouvrirPdf() {
  if (!facture.value) return
  try {
    await ouvrirPDF(`/factures/${facture.value.id}/pdf`, `${facture.value.numero}.pdf`)
  } catch (e) {
    toast.error('Impossible d’ouvrir le PDF')
  }
}

async function ouvrirRecuPaiement(paiement) {
  if (!paiement?.id) return
  try {
    await ouvrirPDF(`/paiements/${paiement.id}/recu`, `${paiement.reference || 'recu-paiement'}.pdf`)
  } catch (e) {
    toast.error('Impossible d’ouvrir le reçu')
  }
}

async function ouvrirDocumentLie(document) {
  if (!document?.id) return
  try {
    await ouvrirPDF(`/factures/${document.id}/pdf`, `${document.numero || 'document-lie'}.pdf`)
  } catch (e) {
    toast.error('Impossible d’ouvrir le document lié')
  }
}

function openLinkedFacture(document) {
  if (!document?.id) return
  router.push({ name: 'facture-detail', params: { id: document.id }, query: { tab: 'fiche' } })
}

function quantiteRestanteAvoir(ligne) {
  return Math.max(parseFloat(ligne?.quantite_restant_avoir ?? Math.abs(parseFloat(ligne?.quantite || 0))), 0)
}

function quantiteRestanteAvoirById(id) {
  const ligne = (facture.value?.lignes || []).find(item => Number(item.id) === Number(id))
  return quantiteRestanteAvoir(ligne)
}

function toggleLigneAvoir(ligne) {
  if (lignesAvoirPartiel[ligne.id]) {
    delete lignesAvoirPartiel[ligne.id]
  } else {
    lignesAvoirPartiel[ligne.id] = quantiteRestanteAvoir(ligne)
  }
}

async function handleCreerAvoir() {
  if (!facture.value || !canSubmitAvoir.value) return
  creatingAvoir.value = true
  try {
    const payload = {
      type_avoir: avoirForm.type_avoir,
      motif: avoirForm.motif.trim(),
    }
    if (avoirForm.type_avoir === 'partiel') {
      payload.lignes_partielles = Object.entries(lignesAvoirPartiel)
        .filter(([, quantite]) => parseFloat(quantite || 0) > 0)
        .map(([ligne_id, quantite]) => ({
          ligne_id: parseInt(ligne_id),
          quantite: parseFloat(quantite),
        }))
    }

    const { data } = await api.post(`/factures/${facture.value.id}/creer-avoir`, payload)
    toast.success(data.message || 'Avoir créé')
    await loadAll()
    activeTab.value = 'avoirs'
  } catch (err) {
    toastError(err, 'Erreur lors de la création de l’avoir')
  } finally {
    creatingAvoir.value = false
  }
}

async function handleAnnuler() {
  if (!facture.value || annulationForm.motif.trim().length < 3) return
  annulationLoading.value = true
  try {
    const { data } = await api.post(`/factures/${facture.value.id}/annuler`, {
      motif: annulationForm.motif.trim(),
    })
    toast.success(data.message || 'Facture annulée')
    await loadAll()
    activeTab.value = 'avoirs'
  } catch (err) {
    toastError(err, 'Erreur lors de l’annulation')
  } finally {
    annulationLoading.value = false
  }
}

function goBack() {
  router.push('/factures')
}

function toastError(err, fallback) {
  const errors = err.response?.data?.errors || err.response?.data?.validation_controle?.erreurs
  const firstError = Array.isArray(errors) ? errors[0] : errors ? Object.values(errors).flat()[0] : null
  toast.error(firstError || err.response?.data?.message || fallback)
}

function formatPrice(n) { return new Intl.NumberFormat('fr-FR').format(Math.round(n || 0)) }
function formatQte(n) { return parseFloat(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 3 }) }
function formatDate(d) { return d ? new Date(d).toLocaleDateString('fr-FR') : '–' }
function formatDateTime(d) { return d ? new Date(d).toLocaleString('fr-FR') : '–' }
function commercialStatus(f) {
  return f?.statut_commercial || f?.avoir_resume?.statut_commercial || f?.statut
}
function statutLabel(s) {
  return {
    brouillon: 'Brouillon',
    validee: 'Validée',
    envoyee: 'Envoyée',
    partiellement_payee: 'Partiel.',
    payee: 'Payée',
    impayee: 'Impayée',
    annulee: 'Annulée',
    avoir: 'Avoir',
    avoir_partiel: 'Avoir partiel',
    avoir_total: 'Avoir total',
  }[s] || s
}
function statutBadge(s) {
  return {
    brouillon: 'bg-gray-100 text-gray-700',
    validee: 'bg-blue-100 text-blue-800',
    envoyee: 'bg-indigo-100 text-indigo-800',
    partiellement_payee: 'bg-yellow-100 text-yellow-800',
    payee: 'bg-green-100 text-green-800',
    impayee: 'bg-orange-100 text-orange-800',
    annulee: 'bg-red-100 text-red-800',
    avoir: 'bg-red-50 text-red-700',
    avoir_partiel: 'bg-rose-100 text-rose-800',
    avoir_total: 'bg-red-100 text-red-800',
  }[s] || 'bg-gray-100'
}
function typeAvoirLabel(type) {
  return { total: 'Avoir total', partiel: 'Avoir partiel' }[type] || 'Avoir'
}
function modePaiementLabel(mode) {
  return {
    especes: 'Espèces',
    cheque: 'Chèque',
    virement: 'Virement',
    carte_bancaire: 'Carte bancaire',
    mobile_money: 'Mobile money',
    wave: 'Wave',
    orange_money: 'Orange Money',
    free_money: 'Free Money',
    compensation: 'Compensation',
    autre: 'Autre',
  }[mode] || mode || 'Paiement'
}
function actionLabel(action) {
  return {
    note: 'Note',
    relance_email: 'Relance email',
    appel: 'Appel',
    whatsapp: 'WhatsApp',
    promesse_paiement: 'Promesse de paiement',
    litige: 'Litige',
    paiement_recu: 'Paiement reçu',
    cloture: 'Clôture',
  }[action] || action || 'Suivi'
}
function canRelancer(f) {
  return Boolean(f?.client?.email)
    && f.type !== 'avoir'
    && !['annulee', 'brouillon'].includes(f.statut)
    && parseFloat(f.reste_a_payer || 0) > 0
}
function relanceFactureEmailDraft(f) {
  const client = f.client || {}
  if (!client.email) return buildEmailDraft()
  const reste = parseFloat(f.reste_a_payer || 0)
  return buildEmailDraft({
    to: client.email,
    subject: `Relance facture ${f.numero || ''} - ${client.nom || ''}`.trim(),
    body: [
      `Bonjour${client.nom ? ` ${client.nom}` : ''},`,
      '',
      `Nous revenons vers vous concernant la facture ${f.numero || ''}${f.objet ? ` (${f.objet})` : ''}.`,
      `Date facture : ${formatDate(f.date_facture)}.`,
      `Échéance : ${formatDate(f.date_echeance)}.`,
      `Montant total : ${formatPrice(f.total_ttc)}.`,
      reste > 0 ? `Reste à payer : ${formatPrice(reste)}.` : '',
      '',
      'Pouvez-vous nous confirmer la date de règlement prévue ?',
      '',
      'Cordialement,',
      auth.user?.name || 'XELLTEKK',
    ].filter(Boolean).join('\n'),
    context_type: 'facture',
    context_id: f.id,
  })
}

onMounted(loadAll)

watch(() => route.params.id, loadAll)
watch(() => route.name, loadAll)
watch(() => route.query.tab, () => {
  if (!isInvoiceDetailRoute.value) return
  activeTab.value = routeTab()
})

onBeforeRouteLeave(async () => {
  if (formDirty.value) {
    return await appConfirm('Quitter la saisie ? Les modifications non enregistrées seront perdues.')
  }
  return true
})
</script>
