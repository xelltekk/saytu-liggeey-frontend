<template>
  <div class="caisse-page space-y-4">
    <section v-if="proposedSale || agentSession || saleWarning" class="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-950" role="status">
      <strong>SAYTU AI · Vente en caisse</strong>
      <template v-if="proposedSale">
        <p>{{ proposedSale.value }} × {{ proposedSale.product.libelle }} · {{ modePaiementLabel(proposedSale.mode) }}</p>
        <p v-if="!session">Ouvrez une session de caisse pour continuer.</p>
        <p v-else-if="panier.length">Terminez ou videz le panier actuel avant de reprendre cette proposition.</p>
        <button type="button" class="btn-primary mr-2 mt-2" :disabled="!session || !!panier.length || saving || checkingSale || saleLocked" @click="applySale">Ajouter au panier</button>
        <button type="button" :disabled="checkingSale" @click="proposedSale=null">Ignorer</button>
      </template>
      <p v-if="agentSession">Vérifiez le ticket. Une confirmation sera demandée avant encaissement.</p>
      <p v-if="saleWarning" class="text-amber-900">{{ saleWarning }}</p>
    </section>
    <div class="caisse-summary">
      <div class="min-w-0">
        <p class="text-xs font-black uppercase tracking-[0.18em] text-[color:var(--saytu-primary,#2563eb)]">Caisse</p>
        <h2 class="truncate text-lg font-black text-[color:var(--saytu-shell-text,#0f172a)]">Vue rapide du jour</h2>
      </div>
      <span v-if="loading" role="status">Actualisation des indicateurs…</span>
      <button v-else-if="!stats.disponible" class="btn-secondary" @click="loadCaisse">Indicateurs indisponibles · Réessayer</button>
      <div v-else class="caisse-summary-items">
        <div v-for="item in summaryItems" :key="item.key" class="caisse-summary-chip">
          <span>{{ item.label }}</span>
          <strong :class="item.class">{{ item.value }}</strong>
        </div>
      </div>
    </div>

    <div v-if="loading" class="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
      Chargement...
    </div>

    <section
      v-if="!loading && stats.disponible && (statsVentesParMode.length || statsVentesParVendeur.length || Number(stats.remboursements_jour || 0) || Number(stats.tickets_annules_jour || 0))"
      class="grid grid-cols-1 gap-3 lg:grid-cols-4"
    >
      <article class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-3 shadow-sm">
        <h3 class="text-xs font-black uppercase tracking-wide text-[color:var(--saytu-primary,#2563eb)]">Ventes par paiement</h3>
        <div class="mt-2 space-y-1">
          <div v-for="item in statsVentesParMode" :key="item.mode" class="flex items-center justify-between text-sm">
            <span class="text-[color:var(--saytu-topbar-subtitle,#64748b)]">{{ modePaiementLabel(item.mode) }}</span>
            <strong class="font-mono text-[color:var(--saytu-shell-text,#0f172a)]">{{ formatPrice(item.total) }}</strong>
          </div>
          <p v-if="statsVentesParMode.length === 0" class="text-xs text-slate-400">Aucune vente aujourd’hui.</p>
        </div>
      </article>
      <article class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-3 shadow-sm">
        <h3 class="text-xs font-black uppercase tracking-wide text-[color:var(--saytu-primary,#2563eb)]">Ventes par vendeur</h3>
        <div class="mt-2 space-y-1">
          <div v-for="item in statsVentesParVendeur" :key="item.user_id || item.vendeur" class="flex items-center justify-between text-sm">
            <span class="truncate text-[color:var(--saytu-topbar-subtitle,#64748b)]">{{ item.vendeur }}</span>
            <strong class="font-mono text-[color:var(--saytu-shell-text,#0f172a)]">{{ formatPrice(item.total) }}</strong>
          </div>
          <p v-if="statsVentesParVendeur.length === 0" class="text-xs text-slate-400">Aucun vendeur actif.</p>
        </div>
      </article>
      <article class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-3 shadow-sm">
        <h3 class="text-xs font-black uppercase tracking-wide text-[color:var(--saytu-primary,#2563eb)]">Contrôles du jour</h3>
        <div class="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div class="rounded-xl bg-[color:var(--saytu-soft,#f8fafc)] p-2">
            <span class="block text-xs text-[color:var(--saytu-topbar-subtitle,#64748b)]">Remboursements</span>
            <strong class="font-mono text-red-700">{{ formatPrice(stats.remboursements_jour) }}</strong>
          </div>
          <div class="rounded-xl bg-[color:var(--saytu-soft,#f8fafc)] p-2">
            <span class="block text-xs text-[color:var(--saytu-topbar-subtitle,#64748b)]">Tickets annulés</span>
            <strong class="font-mono text-amber-700">{{ stats.tickets_annules_jour || 0 }}</strong>
          </div>
        </div>
      </article>
      <article class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-3 shadow-sm">
        <h3 class="text-xs font-black uppercase tracking-wide text-[color:var(--saytu-primary,#2563eb)]">Rapport caisse</h3>
        <div class="mt-2 space-y-1 text-sm">
          <div class="flex items-center justify-between">
            <span class="text-[color:var(--saytu-topbar-subtitle,#64748b)]">Ticket moyen</span>
            <strong class="font-mono text-[color:var(--saytu-shell-text,#0f172a)]">{{ formatPrice(stats.ticket_moyen_jour) }}</strong>
          </div>
          <div v-if="stats.cout_visible" class="flex items-center justify-between">
            <span class="text-[color:var(--saytu-topbar-subtitle,#64748b)]">Marge estimée</span>
            <strong class="font-mono text-emerald-700">{{ stats.marge_estimee_jour == null ? '—' : formatPrice(stats.marge_estimee_jour) }}</strong>
            <small v-if="stats.lignes_sans_cout">{{ stats.lignes_sans_cout }} ligne(s) exclue(s), coût ou unité à vérifier</small>
          </div>
          <p v-if="statsVentesParProduit[0]" class="truncate text-xs text-slate-500">
            Top : {{ statsVentesParProduit[0].designation }} · {{ formatPrice(statsVentesParProduit[0].total) }}
          </p>
        </div>
      </article>
    </section>

    <div v-if="!loading && isAdmin && !session" class="space-y-5">
      <section class="caisse-tabs-wrap">
        <div class="caisse-tabs">
          <button
            type="button"
            class="caisse-tab"
            :class="activeCaisseTab !== 'factures-comptoir' ? 'caisse-tab-active' : 'caisse-tab-idle'"
            @click="activeCaisseTab = 'vente'"
          >
            <span>Suivi caisse</span>
            <small v-if="sessionsOuvertes.length">{{ sessionsOuvertes.length }}</small>
          </button>
          <button
            type="button"
            class="caisse-tab"
            :class="activeCaisseTab === 'factures-comptoir' ? 'caisse-tab-active' : 'caisse-tab-idle'"
            @click="activeCaisseTab = 'factures-comptoir'"
          >
            <span>Factures comptoir</span>
            <small v-if="facturesComptoirTotal">{{ facturesComptoirTotal }}</small>
          </button>
        </div>
      </section>

      <div v-show="activeCaisseTab !== 'factures-comptoir'" class="grid grid-cols-1 gap-5 xl:grid-cols-[420px_1fr]">
      <div class="rounded-lg border border-slate-200 bg-white">
        <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h3 class="font-bold text-slate-900">Historique des caisses</h3>
            <p class="text-xs text-slate-500">{{ loading ? "Chargement…" : stats.disponible ? stats.sessions_ouvertes + " actuellement ouverte(s)" : "Comptage indisponible" }}</p>
          </div>
          <div class="flex gap-2">
            <button class="btn-secondary px-3 py-1.5 text-sm" :disabled="exportLoading" @click="exporterSessionsCSV">
              {{ exportLoading ? 'Export...' : 'Exporter' }}
            </button>
            <button class="btn-secondary px-3 py-1.5 text-sm" @click="loadVueAdmin">Actualiser</button>
          </div>
        </div>

        <div class="max-h-[520px] overflow-y-auto">
          <button
            v-for="s in sessionsOuvertes"
            :key="s.id"
            type="button"
            class="block w-full border-b border-slate-100 px-4 py-3 text-left last:border-b-0 hover:bg-slate-50"
            :class="sessionAdminSelection?.id === s.id ? 'bg-cyan-50' : ''"
            @click="selectionnerSessionAdmin(s)"
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="font-semibold text-slate-900">{{ s.reference }}</p>
                <p class="text-sm text-slate-500">{{ s.user?.name || 'Utilisateur' }}</p>
                <p class="text-xs text-slate-400">{{ formatDateTime(s.opened_at) }}</p>
                <p v-if="s.closed_at" class="text-xs text-slate-400">Fermée le {{ formatDateTime(s.closed_at) }}</p>
              </div>
              <div class="text-right">
                <span class="rounded-full px-2 py-1 text-xs font-semibold" :class="s.statut === 'ouverte' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'">
                  {{ s.statut }}
                </span>
                <p class="font-mono font-bold text-slate-900">{{ formatPrice(s.solde_fermeture_theorique) }}</p>
                <p class="text-xs text-slate-500">{{ s.mouvements_count || 0 }} mouvement(s)</p>
                <button
                  v-if="s.statut === 'fermee'"
                  type="button"
                  class="mt-2 text-xs font-semibold text-[color:var(--saytu-primary,#2563eb)] hover:underline"
                  @click.stop="ouvrirCloturePdf(s)"
                >
                  PDF clôture
                </button>
              </div>
            </div>
          </button>

          <div v-if="sessionsOuvertes.length === 0" class="px-4 py-10 text-center text-sm text-slate-400">
            Aucun historique de caisse
          </div>
        </div>
      </div>

      <div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div class="border-b border-slate-200 px-4 py-3">
          <h3 class="font-bold text-slate-900">
            Mouvements {{ sessionAdminSelection ? `- ${sessionAdminSelection.reference}` : '' }}
          </h3>
          <p class="text-xs text-slate-500">
            {{ sessionAdminSelection?.user?.name || 'Selectionnez une caisse ouverte' }}
          </p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3 text-left">Heure</th>
                <th class="px-4 py-3 text-left">Libelle</th>
                <th class="px-4 py-3 text-center">Type</th>
                <th class="px-4 py-3 text-left">Reference</th>
                <th class="px-4 py-3 text-right">Montant</th>
                <th class="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="m in mouvementsAdmin" :key="m.id" class="text-sm">
                <td class="px-4 py-3 text-slate-500">{{ formatTime(m.created_at) }}</td>
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-900">{{ m.libelle }}</p>
                  <p v-if="produitsMouvement(m)" class="text-xs text-slate-600">{{ produitsMouvement(m) }}</p>
                  <p class="text-xs text-slate-500">{{ m.user?.name || 'Utilisateur' }}</p>
                </td>
                <td class="px-4 py-3 text-center">
                  <span class="rounded-full px-2 py-1 text-xs font-semibold" :class="m.sens === 'entree' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'">
                    {{ typeLabel(m.type) }}
                  </span>
                </td>
                <td class="px-4 py-3 text-xs text-slate-500">
                  {{ m.facture?.numero || m.paiement?.reference || m.reference || '-' }}
                </td>
                <td class="px-4 py-3 text-right font-mono font-semibold" :class="m.sens === 'entree' ? 'text-emerald-700' : 'text-red-700'">
                  {{ m.sens === 'entree' ? '+' : '-' }} {{ formatPrice(m.montant) }}
                </td>
                <td class="px-4 py-3 text-right">
                  <button v-if="m.type === 'vente' && m.facture?.id" class="btn-secondary px-3 py-1.5 text-xs" @click="reimprimerTicket(m)">
                    Réimprimer
                  </button>
                </td>
              </tr>
              <tr v-if="mouvementsAdminLoading">
                <td colspan="6" class="px-4 py-10 text-center text-sm text-slate-400">
                  Chargement des mouvements...
                </td>
              </tr>
              <tr v-else-if="mouvementsAdmin.length === 0">
                <td colspan="6" class="px-4 py-10 text-center text-sm text-slate-400">
                  Aucun mouvement a afficher
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="overflow-hidden rounded-lg border border-slate-200 bg-white xl:col-span-2">
        <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h3 class="font-bold text-slate-900">Opérations en temps réel</h3>
            <p class="text-xs text-slate-500">Derniers mouvements de toutes les caisses</p>
          </div>
          <div class="flex gap-2">
            <button class="btn-secondary px-3 py-1.5 text-sm" :disabled="exportLoading" @click="exporterMouvementsCSV()">
              {{ exportLoading ? 'Export...' : 'Exporter' }}
            </button>
            <button class="btn-secondary px-3 py-1.5 text-sm" @click="loadJournalAdmin">Actualiser</button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3 text-left">Heure</th>
                <th class="px-4 py-3 text-left">Caisse</th>
                <th class="px-4 py-3 text-left">Opération</th>
                <th class="px-4 py-3 text-left">Client / Référence</th>
                <th class="px-4 py-3 text-right">Montant</th>
                <th class="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="m in journalAdmin" :key="m.id" class="text-sm">
                <td class="px-4 py-3 text-slate-500">{{ formatDateTime(m.created_at) }}</td>
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-900">{{ m.session?.reference || '-' }}</p>
                  <p class="text-xs text-slate-500">{{ m.session?.user?.name || m.user?.name || 'Utilisateur' }}</p>
                </td>
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-900">{{ m.libelle }}</p>
                  <p v-if="produitsMouvement(m)" class="text-xs text-slate-600">{{ produitsMouvement(m) }}</p>
                </td>
                <td class="px-4 py-3 text-slate-600">
                  <p>{{ m.facture?.client?.nom || '-' }}</p>
                  <p class="text-xs">{{ m.facture?.numero || m.paiement?.reference || m.reference || '-' }}</p>
                </td>
                <td class="px-4 py-3 text-right font-mono font-semibold" :class="m.sens === 'entree' ? 'text-emerald-700' : 'text-red-700'">
                  {{ m.sens === 'entree' ? '+' : '-' }} {{ formatPrice(m.montant) }}
                </td>
                <td class="px-4 py-3 text-right">
                  <button v-if="m.type === 'vente' && m.facture?.id" class="btn-secondary px-3 py-1.5 text-xs" @click="reimprimerTicket(m)">
                    Réimprimer
                  </button>
                </td>
              </tr>
              <tr v-if="journalAdmin.length === 0">
                <td colspan="6" class="px-4 py-10 text-center text-sm text-slate-400">Aucune opération récente</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      </div>
    </div>

    <div v-else-if="!loading && !session" class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-4">
      <div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 class="text-lg font-black text-[color:var(--saytu-shell-text,#0f172a)]">Ouvrir une caisse</h3>
          <p class="text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">Fond initial, note courte, puis vente directe.</p>
        </div>
        <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" @click="loadCaisse">Actualiser</button>
      </div>

      <form class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[220px_1fr_auto]" @submit.prevent="ouvrirCaisse">
        <input v-model.number="openForm.solde_ouverture" type="number" min="0" step="0.01" class="input" :class="isTouchPos ? 'min-h-14 text-lg' : ''" placeholder="Solde ouverture" />
        <input v-model="openForm.notes_ouverture" type="text" class="input" :class="isTouchPos ? 'min-h-14 text-lg' : ''" placeholder="Note d'ouverture (optionnel)" />
        <button class="btn-primary" :class="isTouchPos ? 'min-h-14 text-base' : ''" :disabled="saving">
          <span v-if="saving">Ouverture...</span>
          <span v-else>Ouvrir la caisse</span>
        </button>
      </form>
    </div>

    <div v-else class="space-y-5">
      <section class="caisse-session-bar">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="caisse-live-dot"></span>
            <span class="text-sm font-black text-[color:var(--saytu-shell-text,#0f172a)]">Session ouverte</span>
            <span class="rounded-full bg-[color:var(--saytu-soft,#eff6ff)] px-2.5 py-1 font-mono text-xs font-bold text-[color:var(--saytu-primary,#2563eb)]">{{ session.reference }}</span>
          </div>
          <p class="mt-1 truncate text-xs text-[color:var(--saytu-topbar-subtitle,#64748b)]">
            Ouverte {{ formatDateTime(session.opened_at) }} · Fond initial {{ formatPrice(session.solde_ouverture) }} · Solde théorique {{ formatPrice(session.solde_fermeture_theorique) }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" @click="loadCaisse">Actualiser</button>
          <button type="button" class="btn-primary rounded-full px-4 py-2 text-sm" @click="activeCaisseTab = 'cloture'">Clôturer</button>
        </div>
      </section>

      <section class="caisse-tabs-wrap">
        <div class="caisse-tabs">
          <button
            v-for="tab in caisseTabs"
            :key="tab.key"
            type="button"
            class="caisse-tab"
            :class="activeCaisseTab === tab.key ? 'caisse-tab-active' : 'caisse-tab-idle'"
            @click="activeCaisseTab = tab.key"
          >
            <span>{{ tab.label }}</span>
            <small v-if="tab.badge">{{ tab.badge }}</small>
          </button>
        </div>
      </section>

      <section v-show="activeCaisseTab === 'vente'" class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div class="space-y-4">
          <div>
            <div class="relative">
              <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">&#9906;</span>
              <input
                v-model="productSearch"
                type="search"
                class="input min-h-12 rounded-full border-slate-200 bg-white pl-10 shadow-sm"
                placeholder="Rechercher ou scanner un code-barres..."
                @keydown.enter.prevent="ajouterProduitDepuisRecherche"
              />
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Lecteur 2D compatible : scannez le code-barres ou la r&eacute;f&eacute;rence SKU pour ajouter directement au panier.</span>
              <span class="rounded-full px-2 py-1 font-black" :class="hardwareConfig.captureScanner ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'">
                {{ hardwareConfig.captureScanner ? 'Scan global actif' : 'Scan global désactivé' }}
              </span>
              <span v-if="lastScanCode" class="rounded-full bg-cyan-50 px-2 py-1 font-mono font-bold text-cyan-700">Dernier scan : {{ lastScanCode }}</span>
            </div>
          </div>

          <div class="max-h-[62vh] overflow-y-auto pr-1">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              <button
                v-for="p in produits"
                :key="p.id"
                type="button"
                class="group overflow-hidden rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[color:var(--saytu-primary,#2563eb)] hover:shadow-lg active:scale-[0.99]"
                @click="ajouterAuPanier(p)"
              >
                <div class="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-[color:var(--saytu-soft,#f8fafc)] ring-1 ring-[color:var(--saytu-border,#e2e8f0)] sm:h-32">
                  <img v-if="imageProduit(p)" :src="imageProduit(p)" :alt="p.libelle" class="h-full w-full object-contain p-2 transition duration-200 group-hover:scale-105" />
                  <div v-else class="flex h-full w-full items-center justify-center text-3xl text-slate-300">&#9633;</div>
                </div>
                <div class="mt-2 min-h-[72px]">
                  <h3 class="line-clamp-2 text-sm font-black uppercase tracking-tight text-slate-950">{{ p.libelle }}</h3>
                  <p class="mt-1 font-mono text-sm font-black text-violet-600">{{ formatPrice(prixCaisse(p)) }}</p>
                  <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span :class="productTypeBadgeClass(p.type)">{{ productTypeLabel(p.type) }}</span>
                    <span v-if="p.type === 'pack'">Stock via composants</span>
                    <span v-else>Reste : {{ productStockManaged(p) ? stockDisponible(p) : '-' }}</span>
                    <span v-if="p.reference" class="font-mono">{{ p.reference }}</span>
                  </div>
                </div>
              </button>
            </div>

            <div v-if="produits.length === 0" class="rounded-[1.5rem] border border-dashed border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-400">
              Aucun produit trouv&eacute;
            </div>
          </div>
        </div>

        <aside class="xl:sticky xl:top-3 xl:self-start">
          <div class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-3 shadow-lg shadow-slate-200/50">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-black text-slate-950">Panier</h3>
              <span class="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">{{ panier.length }} article(s)</span>
            </div>

            <div class="mt-3 space-y-2">
              <ClientSearchSelect
                v-model="posForm.client_id"
                endpoint="/caisse/clients"
                placeholder="Rechercher client existant (nom, téléphone...)"
                @selected="selectionnerClientCaisse"
                @cleared="effacerClientSelectionne"
              />
              <div v-if="posForm.client_id" class="flex items-center justify-between rounded-2xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                <span>Client existant sélectionné</span>
                <button type="button" class="text-emerald-800 underline" @click="effacerClientSelectionne">Saisie libre</button>
              </div>
              <div v-if="posForm.client_id" class="rounded-2xl border border-cyan-100 bg-cyan-50/70 p-3 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-black uppercase tracking-wide text-cyan-700">Derniers achats</span>
                  <button type="button" class="font-bold text-cyan-700 underline" :disabled="clientHistoryLoading" @click="loadHistoriqueClientCaisse(posForm.client_id)">
                    {{ clientHistoryLoading ? '...' : 'Actualiser' }}
                  </button>
                </div>
                <div v-if="clientHistoryLoading" class="mt-2 text-slate-500">Chargement...</div>
                <div v-else-if="clientHistory.length" class="mt-2 space-y-1">
                  <div v-for="item in clientHistory.slice(0, 3)" :key="item.id" class="flex items-center justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5">
                    <span class="truncate">
                      <strong>{{ item.numero }}</strong>
                      <small class="block text-slate-500">{{ formatDate(item.date_facture) }} · {{ item.lignes?.[0]?.designation || 'Vente caisse' }}</small>
                    </span>
                    <strong class="font-mono text-cyan-700">{{ formatPrice(item.total_ttc) }}</strong>
                  </div>
                </div>
                <div v-else class="mt-2 text-slate-500">Aucun achat caisse retrouvé.</div>
              </div>
              <input v-model="posForm.client_nom" class="input rounded-full" :placeholder="posForm.document_type === 'facture' ? 'Nom du client obligatoire' : 'Nom du client (optionnel)'" />
              <input
                v-model="posForm.client_telephone"
                type="tel"
                inputmode="tel"
                class="input rounded-full"
                placeholder="Téléphone client (optionnel)"
              />
              <input
                v-if="encaissements.length === 1 && encaissements[0].mode_paiement !== 'especes'"
                v-model="encaissements[0].reference_paiement"
                class="input rounded-full"
                placeholder="R&eacute;f&eacute;rence paiement (optionnel)"
              />
              <input
                v-if="encaissements.length === 1 && encaissements[0].mode_paiement === 'especes'"
                v-model.number="encaissements[0].montant_recu"
                type="number"
                min="0"
                step="0.01"
                class="input rounded-full"
                placeholder="Esp&egrave;ces re&ccedil;ues"
              />
            </div>

            <div class="mt-4 flex items-center justify-between text-xs uppercase tracking-wide text-slate-500">
              <span>Mode pr&eacute;f&eacute;r&eacute;</span>
              <span>{{ modePaiementLabel(encaissements[0]?.mode_paiement || 'especes') }}</span>
            </div>
            <div v-if="encaissements.length === 1" class="mt-2 grid grid-cols-2 gap-2">
              <button
                v-for="mode in modesPaiementRapides"
                :key="mode.value"
                type="button"
                class="touch-pay-btn rounded-full"
                :class="encaissements[0].mode_paiement === mode.value ? 'touch-pay-btn-active' : ''"
                @click="encaissements[0].mode_paiement = mode.value"
              >
                {{ mode.label }}
              </button>
            </div>
            <details v-if="encaissements.length === 1" class="mt-3 rounded-2xl border border-dashed border-sky-200 bg-sky-50/40 p-3">
              <summary class="cursor-pointer text-sm font-black text-sky-700">Autres moyens / ajouter</summary>
              <div class="mt-3 space-y-3">
                <div class="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                  <input
                    v-model="modePaiementForm.label"
                    class="input rounded-full"
                    placeholder="Ex: YAS Money, Free Money..."
                    @keyup.enter.prevent="ajouterModePaiement"
                  />
                  <button type="button" class="btn-secondary rounded-full px-4 py-2 text-xs" @click="ajouterModePaiement">
                    Ajouter
                  </button>
                </div>
                <p class="text-xs text-slate-500">
                  Le bloc reste limité à 4 boutons, mais vous pouvez choisir quels moyens apparaissent en raccourci.
                </p>
                <div class="rounded-2xl border border-sky-100 bg-white/80 p-3">
                  <div class="flex items-center justify-between gap-3">
                    <p class="text-xs font-black uppercase tracking-wide text-sky-700">Boutons rapides</p>
                    <span class="text-[11px] font-bold text-slate-400">4 maximum</span>
                  </div>
                  <div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label v-for="slot in 4" :key="`quick-mode-${slot}`" class="space-y-1 text-xs font-bold text-slate-500">
                      <span>Bouton {{ slot }}</span>
                      <select
                        class="input rounded-full text-sm"
                        :value="modesPaiementRapidesCodes[slot - 1]"
                        @change="changerModePaiementRapide(slot - 1, $event.target.value)"
                      >
                        <option
                          v-for="mode in modesPaiementDisponibles"
                          :key="`quick-${slot}-${mode.value}`"
                          :value="mode.value"
                          :disabled="modePaiementRapideDejaSelectionne(mode.value, slot - 1)"
                        >
                          {{ mode.label }}
                        </option>
                      </select>
                    </label>
                  </div>
                </div>
                <div v-if="modesPaiementSecondaires.length" class="flex flex-wrap gap-2">
                  <button
                    v-for="mode in modesPaiementSecondaires"
                    :key="mode.value"
                    type="button"
                    class="rounded-full border border-sky-200 px-3 py-1.5 text-xs font-black text-sky-700 transition hover:bg-white"
                    :class="encaissements[0].mode_paiement === mode.value ? 'bg-white ring-2 ring-sky-300' : 'bg-sky-50/80'"
                    @click="encaissements[0].mode_paiement = mode.value"
                  >
                    {{ mode.label }}
                  </button>
                </div>
                <div v-if="modesPaiementPersonnalises.length" class="flex flex-wrap gap-2 border-t border-sky-100 pt-2">
                  <span
                    v-for="mode in modesPaiementPersonnalises"
                    :key="`custom-${mode.value}`"
                    class="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600"
                  >
                    {{ mode.label }}
                    <button type="button" class="text-red-500 hover:text-red-700" title="Retirer ce moyen" @click="supprimerModePaiement(mode.value)">&times;</button>
                  </span>
                </div>
              </div>
            </details>

            <div class="mt-4 max-h-[30vh] space-y-2 overflow-y-auto pr-1">
              <div v-for="ligne in panier" :key="ligne.produit_id" class="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-bold text-slate-900">{{ ligne.libelle }}</p>
                    <p class="font-mono text-xs text-slate-500">
                      {{ formatPrice(ligne.prix_ttc) }}
                      <span v-if="ligne.type === 'pack'" class="ml-1 rounded-full bg-cyan-100 px-2 py-0.5 font-sans font-black uppercase tracking-wide text-cyan-700">Pack</span>
                    </p>
                  </div>
                  <button class="rounded-full px-2 py-1 text-xs font-bold text-red-500 hover:bg-red-50" @click="retirerDuPanier(ligne.produit_id)">&times;</button>
                </div>
                <div class="mt-3 grid grid-cols-[38px_1fr_38px_auto] items-center gap-2">
                  <button type="button" class="touch-step-btn h-9 w-9" @click="decrementerLigne(ligne)">-</button>
                  <input v-model.number="ligne.quantite" type="number" min="0.001" step="1" class="input h-9 rounded-full text-center text-sm" />
                  <button type="button" class="touch-step-btn h-9 w-9" @click="incrementerLigne(ligne)">+</button>
                  <strong class="whitespace-nowrap font-mono text-sm text-slate-900">{{ formatPrice(totalLigne(ligne)) }}</strong>
                </div>
              </div>

              <div v-if="panier.length === 0" class="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center text-sm text-slate-400">
                <div class="text-4xl">&#128722;</div>
                <p class="mt-2">S&eacute;lectionnez des produits</p>
              </div>
            </div>

            <div class="mt-4 border-t border-slate-100 pt-3">
              <label class="text-xs font-semibold uppercase tracking-wide text-slate-500">Remise %</label>
              <input v-if="panier.length" v-model.number="panier[0].remise_pourcent" type="number" min="0" :max="remiseMaxCaisse" step="0.01" class="input mt-1 rounded-full" placeholder="Remise globale" @input="appliquerRemiseGlobale" />
              <p v-if="panier.length && isTouchPos" class="mt-1 text-[11px] font-semibold text-amber-700">
                Remise caissier limitée à {{ remiseMaxCaisse }}%. Au-delà, validation gérant nécessaire.
              </p>
              <div class="mt-2 rounded-2xl bg-slate-50 p-3 text-sm">
                <div class="flex justify-between text-slate-500"><span>Sous-total</span><strong>{{ formatPrice(totauxPanier.ht) }}</strong></div>
                <div class="mt-1 flex justify-between text-slate-500"><span>TVA caisse</span><strong>0</strong></div>
                <div class="mt-3 flex justify-between text-lg font-black text-slate-950"><span>Total sans TVA</span><strong class="text-violet-600">{{ formatPrice(totauxPanier.ttc) }}</strong></div>
              </div>
            </div>

            <div class="mt-4 grid grid-cols-2 gap-2">
              <button type="button" class="touch-pay-btn rounded-full" :class="posForm.document_type === 'ticket' ? 'touch-pay-btn-active' : ''" @click="posForm.document_type = 'ticket'">Ticket</button>
              <button type="button" class="touch-pay-btn rounded-full" :class="posForm.document_type === 'facture' ? 'touch-pay-btn-active' : ''" @click="posForm.document_type = 'facture'">Facture</button>
            </div>

            <details class="mt-3 rounded-2xl border border-slate-100 bg-white p-3">
              <summary class="cursor-pointer text-sm font-bold text-slate-700">Paiement fractionn&eacute;</summary>
              <div class="mt-3 space-y-2">
                <button type="button" class="btn-secondary w-full rounded-full px-3 py-2 text-xs" @click="ajouterEncaissement">
                  {{ isPaiementFractionne ? '+ Moyen de paiement' : '+ Fractionner' }}
                </button>
                <div v-for="(encaissement, index) in encaissements" v-if="isPaiementFractionne" :key="encaissement.id" class="space-y-2 rounded-xl border border-slate-200 p-2">
                  <div class="grid grid-cols-[1fr_auto] gap-2">
                    <select v-model="encaissement.mode_paiement" class="input rounded-full">
                      <option v-for="mode in modesPaiementDisponibles" :key="mode.value" :value="mode.value">
                        {{ mode.label }}
                      </option>
                    </select>
                    <button v-if="encaissements.length > 1" type="button" class="px-2 text-red-600" title="Supprimer ce paiement" @click="retirerEncaissement(index)">&times;</button>
                  </div>
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                    <input v-model.number="encaissement.montant" type="number" min="0.01" step="0.01" class="input rounded-full" placeholder="Montant pay&eacute;" />
                    <button type="button" class="btn-secondary rounded-full px-3 text-xs" @click="completerEncaissement(index)">Solde</button>
                  </div>
                  <input v-if="encaissement.mode_paiement !== 'especes'" v-model="encaissement.reference_paiement" class="input rounded-full" placeholder="R&eacute;f&eacute;rence paiement" />
                </div>
              </div>
            </details>

            <div class="mt-3 space-y-1 text-sm">
              <div class="flex justify-between"><span>Pay&eacute;</span><strong>{{ formatPrice(totalEncaissements) }}</strong></div>
              <div class="flex justify-between" :class="resteAEncaisser > 0.01 ? 'text-red-700' : 'text-green-700'"><span>Reste &agrave; encaisser</span><strong>{{ formatPrice(resteAEncaisser) }}</strong></div>
              <div v-if="excedentEncaissement > 0.01" class="flex justify-between font-bold text-red-700"><span>Montant en trop</span><strong>{{ formatPrice(excedentEncaissement) }}</strong></div>
              <div v-if="monnaieARendre > 0" class="flex justify-between text-blue-700"><span>Monnaie &agrave; rendre</span><strong>{{ formatPrice(monnaieARendre) }}</strong></div>
            </div>

            <button class="mt-4 w-full rounded-2xl bg-violet-600 px-5 py-3 text-base font-black text-white shadow-xl shadow-violet-200 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-violet-300" :disabled="saving || saleLocked || checkingSale || panier.length === 0 || Math.abs(ecartEncaissement) > 0.01" @click="encaisserVente">
              <span v-if="saving">Encaissement...</span>
              <span v-else>Encaisser</span>
            </button>
            <button type="button" class="mt-2 w-full rounded-full px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50" :disabled="panier.length === 0" @click="viderPanier">Vider le panier</button>
          </div>
        </aside>
      </section>

      <section v-show="activeCaisseTab === 'mouvements'" class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-4">
        <div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 class="text-lg font-black text-[color:var(--saytu-shell-text,#0f172a)]">Mouvement manuel</h3>
            <p class="text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">Entrée, sortie, correction ou retrait avec motif obligatoire.</p>
          </div>
          <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" @click="loadCaisse">Actualiser</button>
        </div>
        <form class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2" @submit.prevent="ajouterMouvement">
          <select v-model="movementForm.sens" class="input">
            <option value="entree">Entr&eacute;e</option>
            <option value="sortie">Sortie</option>
          </select>
          <select v-model="movementForm.type" class="input">
            <option value="vente">Vente boutique</option>
            <option value="encaissement">Encaissement facture</option>
            <option value="depense">D&eacute;pense</option>
            <option value="retrait">Retrait caisse</option>
            <option value="depot">D&eacute;p&ocirc;t caisse</option>
            <option value="correction">Correction</option>
            <option value="remboursement">Remboursement</option>
            <option value="autre">Autre</option>
          </select>
          <input v-model="movementForm.libelle" class="input md:col-span-2" placeholder="Libell&eacute;" />
          <input v-model.number="movementForm.montant" type="number" min="0.01" step="0.01" class="input" placeholder="Montant" />
          <select v-model="movementForm.mode_paiement" class="input">
            <option v-for="mode in modesPaiementDisponibles" :key="mode.value" :value="mode.value">
              {{ mode.label }}
            </option>
          </select>
          <input v-model="movementForm.reference" class="input md:col-span-2" placeholder="R&eacute;f&eacute;rence ticket, facture ou transaction" />
          <textarea v-model="movementForm.description" class="input md:col-span-2" rows="2" placeholder="Description (optionnel)"></textarea>
          <div class="md:col-span-2 flex justify-end">
            <button class="btn-primary" :disabled="saving">
              <span v-if="saving">Enregistrement...</span>
              <span v-else>Ajouter le mouvement</span>
            </button>
          </div>
        </form>
      </section>

      <section v-show="activeCaisseTab === 'historique'" id="historique-caisse" class="overflow-hidden rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)]">
        <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h3 class="font-black text-[color:var(--saytu-shell-text,#0f172a)]">Historique et réimpression</h3>
            <p class="text-xs text-[color:var(--saytu-topbar-subtitle,#64748b)]">{{ mouvements.length }} mouvement(s) sur cette session.</p>
          </div>
          <div class="flex gap-2">
            <button class="btn-secondary px-3 py-1.5 text-sm" :disabled="exportLoading" @click="exporterMouvementsCSV(session.id)">
              {{ exportLoading ? 'Export...' : 'Exporter' }}
            </button>
            <button type="button" class="btn-secondary px-3 py-1.5 text-sm" @click="ouvrirCloturePdf(session)">PDF clôture</button>
            <button type="button" class="btn-secondary px-3 py-1.5 text-sm" @click="loadMouvements">Actualiser</button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3 text-left">Heure</th>
                <th class="px-4 py-3 text-left">Libell&eacute;</th>
                <th class="px-4 py-3 text-center">Type</th>
                <th class="px-4 py-3 text-right">Montant</th>
                <th class="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="m in mouvements" :key="m.id" class="text-sm">
                <td class="px-4 py-3 text-slate-500">{{ formatTime(m.created_at) }}</td>
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-900">{{ m.libelle }}</p>
                  <p v-if="produitsMouvement(m)" class="text-xs text-slate-600">{{ produitsMouvement(m) }}</p>
                  <p class="text-xs text-slate-500">{{ m.reference || m.mode_paiement }}</p>
                </td>
                <td class="px-4 py-3 text-center">
                  <span class="rounded-full px-2 py-1 text-xs font-semibold" :class="m.sens === 'entree' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'">
                    {{ typeLabel(m.type) }}
                  </span>
                </td>
                <td class="px-4 py-3 text-right font-mono font-semibold" :class="m.sens === 'entree' ? 'text-emerald-700' : 'text-red-700'">
                  {{ m.sens === 'entree' ? '+' : '-' }} {{ formatPrice(m.montant) }}
                </td>
                <td class="px-4 py-3 text-right">
                  <button v-if="m.type === 'vente' && m.facture?.id" class="btn-secondary px-3 py-1.5 text-xs" @click="reimprimerTicket(m)">
                    R&eacute;imprimer
                  </button>
                </td>
              </tr>
              <tr v-if="mouvements.length === 0">
                <td colspan="5" class="px-4 py-10 text-center text-sm text-slate-400">Aucun mouvement pour cette caisse</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-show="activeCaisseTab === 'materiel'" class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-4">
        <div class="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 class="text-lg font-black text-[color:var(--saytu-shell-text,#0f172a)]">Matériel caisse</h3>
            <p class="text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">
              Ticket thermique 80 mm, scan code-barres, impression automatique et ouverture tiroir.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" @click="imprimerTicketTest">Test ticket 80 mm</button>
            <button type="button" class="btn-primary rounded-full px-4 py-2 text-sm" @click="ouvrirTiroirCaisse">Ouvrir tiroir</button>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
          <article class="rounded-2xl border border-sky-100 bg-sky-50/60 p-4">
            <p class="text-xs font-black uppercase tracking-wide text-sky-700">Ticket thermique</p>
            <label class="mt-3 block text-sm font-bold text-slate-600">
              Largeur papier
              <select v-model="hardwareConfig.ticketWidth" class="input mt-1 rounded-full" @change="sauvegarderConfigMateriel">
                <option value="80">80 mm</option>
                <option value="58">58 mm</option>
              </select>
            </label>
            <label class="mt-3 flex items-center gap-2 text-sm font-bold text-slate-700">
              <input v-model="hardwareConfig.autoPrint" type="checkbox" class="h-4 w-4" @change="sauvegarderConfigMateriel" />
              Imprimer automatiquement après encaissement ticket
            </label>
            <p class="mt-3 text-xs text-slate-500">
              Conseil : dans Windows, définissez l’imprimante thermique comme imprimante par défaut et choisissez le format papier 80 mm.
            </p>
          </article>

          <article class="rounded-2xl border border-cyan-100 bg-cyan-50/60 p-4">
            <p class="text-xs font-black uppercase tracking-wide text-cyan-700">Scanner code-barres</p>
            <label class="mt-3 flex items-center gap-2 text-sm font-bold text-slate-700">
              <input v-model="hardwareConfig.captureScanner" type="checkbox" class="h-4 w-4" @change="sauvegarderConfigMateriel" />
              Capturer le scan même si le champ recherche n’est pas sélectionné
            </label>
            <label class="mt-3 block text-sm font-bold text-slate-600">
              Longueur minimale reconnue
              <input v-model.number="hardwareConfig.scanMinLength" type="number" min="3" max="30" class="input mt-1 rounded-full" @change="sauvegarderConfigMateriel" />
            </label>
            <p class="mt-3 text-xs text-slate-500">
              Le lecteur doit envoyer la touche Entrée à la fin du scan. Si un produit est trouvé par référence ou code-barres, il est ajouté au panier.
            </p>
          </article>

          <article class="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
            <p class="text-xs font-black uppercase tracking-wide text-emerald-700">Tiroir-caisse</p>
            <label class="mt-3 flex items-center gap-2 text-sm font-bold text-slate-700">
              <input v-model="hardwareConfig.openDrawerAfterSale" type="checkbox" class="h-4 w-4" @change="sauvegarderConfigMateriel" />
              Ouvrir le tiroir après une vente espèces
            </label>
            <label class="mt-3 block text-sm font-bold text-slate-600">
              Méthode d’ouverture
              <select v-model="hardwareConfig.drawerMode" class="input mt-1 rounded-full" @change="sauvegarderConfigMateriel">
                <option value="print">Via impression système</option>
                <option value="serial">Web Serial / port COM</option>
              </select>
            </label>
            <p class="mt-3 text-xs text-slate-500">
              Le mode impression dépend du pilote de l’imprimante. Le mode Web Serial fonctionne seulement si le navigateur autorise le port COM du ticket.
            </p>
          </article>
        </div>
      </section>

      <section v-if="canSuperviseCaisse" v-show="activeCaisseTab === 'rapports'" class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-4">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 class="text-lg font-black text-[color:var(--saytu-shell-text,#0f172a)]">Rapport par caissier</h3>
            <p class="text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">Ventes, tickets, remboursements, annulations et remises sur la période.</p>
          </div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-[auto_auto_auto]">
            <input v-model="rapportFilters.date_from" type="date" class="input rounded-full" />
            <input v-model="rapportFilters.date_to" type="date" class="input rounded-full" />
            <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" :disabled="rapportLoading" @click="loadRapportCaissiers">
              {{ rapportLoading ? 'Chargement...' : 'Actualiser' }}
            </button>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div v-for="item in rapportTotaux" :key="item.label" class="rounded-2xl bg-[color:var(--saytu-soft,#f8fafc)] p-3">
            <span class="text-xs font-black uppercase tracking-wide text-slate-500">{{ item.label }}</span>
            <strong class="mt-1 block font-mono text-lg text-[color:var(--saytu-shell-text,#0f172a)]">{{ item.value }}</strong>
          </div>
        </div>

        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-100">
          <table class="w-full">
            <thead class="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3 text-left">Caissier</th>
                <th class="px-4 py-3 text-right">Tickets</th>
                <th class="px-4 py-3 text-right">Ventes</th>
                <th class="px-4 py-3 text-right">Ticket moyen</th>
                <th class="px-4 py-3 text-right">Remises</th>
                <th class="px-4 py-3 text-right">Remb.</th>
                <th class="px-4 py-3 text-right">Annulations</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="row in rapportCaissiers" :key="row.user_id || row.caissier" class="text-sm">
                <td class="px-4 py-3">
                  <p class="font-black text-slate-900">{{ row.caissier }}</p>
                  <p class="text-xs text-slate-500">{{ row.role || '-' }}</p>
                </td>
                <td class="px-4 py-3 text-right font-mono font-bold">{{ row.tickets }}</td>
                <td class="px-4 py-3 text-right font-mono font-black text-emerald-700">{{ formatPrice(row.ventes) }}</td>
                <td class="px-4 py-3 text-right font-mono">{{ formatPrice(row.ticket_moyen) }}</td>
                <td class="px-4 py-3 text-right font-mono text-amber-700">{{ formatPrice(row.remises) }}</td>
                <td class="px-4 py-3 text-right font-mono text-red-700">{{ formatPrice(row.remboursements) }}</td>
                <td class="px-4 py-3 text-right font-mono">{{ row.annulations }}</td>
              </tr>
              <tr v-if="!rapportLoading && rapportCaissiers.length === 0">
                <td colspan="7" class="px-4 py-10 text-center text-sm text-slate-400">Aucune donnée caisse sur cette période.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="canSuperviseCaisse" v-show="activeCaisseTab === 'audit'" class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-4">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 class="text-lg font-black text-[color:var(--saytu-shell-text,#0f172a)]">Audit caisse</h3>
            <p class="text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">Traçabilité des remises, annulations, remboursements, ouvertures et fermetures.</p>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-[auto_auto_minmax(180px,1fr)_auto]">
            <input v-model="auditFilters.date_from" type="date" class="input rounded-full" />
            <input v-model="auditFilters.date_to" type="date" class="input rounded-full" />
            <input v-model="auditFilters.search" type="search" class="input rounded-full" placeholder="Ticket, motif, utilisateur..." @keyup.enter="loadAuditCaisse" />
            <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" :disabled="auditLoading" @click="loadAuditCaisse">
              {{ auditLoading ? 'Chargement...' : 'Actualiser' }}
            </button>
          </div>
        </div>

        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-100">
          <table class="w-full">
            <thead class="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3 text-left">Date</th>
                <th class="px-4 py-3 text-left">Utilisateur</th>
                <th class="px-4 py-3 text-left">Action</th>
                <th class="px-4 py-3 text-left">Référence / motif</th>
                <th class="px-4 py-3 text-right">Montant</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="item in auditCaisse" :key="`${item.date}-${item.event}-${item.reference}`" class="text-sm">
                <td class="px-4 py-3 text-slate-500">{{ formatDateTime(item.date) }}</td>
                <td class="px-4 py-3">
                  <p class="font-bold text-slate-900">{{ item.user_name || 'Système' }}</p>
                  <p class="text-xs text-slate-500">{{ item.user_role || '-' }}</p>
                </td>
                <td class="px-4 py-3">
                  <span class="rounded-full px-2 py-1 text-xs font-black" :class="auditEventClass(item.event)">
                    {{ auditEventLabel(item.event) }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <p class="font-mono font-bold text-[color:var(--saytu-primary,#2563eb)]">{{ item.reference || '-' }}</p>
                  <p class="text-xs text-slate-500">{{ item.description || item.title || '-' }}</p>
                </td>
                <td class="px-4 py-3 text-right font-mono font-black">{{ item.amount ? formatPrice(item.amount) : '-' }}</td>
              </tr>
              <tr v-if="!auditLoading && auditCaisse.length === 0">
                <td colspan="5" class="px-4 py-10 text-center text-sm text-slate-400">Aucune activité caisse trouvée.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-show="activeCaisseTab === 'cloture'" id="fermeture-caisse" class="rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] p-4">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 class="text-lg font-bold text-slate-900">Fermer la caisse</h3>
            <p class="mt-1 text-sm text-slate-500">Saisissez le montant r&eacute;el compt&eacute; dans la caisse.</p>
          </div>
          <div class="rounded-lg bg-slate-50 p-3 text-sm lg:min-w-72">
            <div class="flex justify-between">
              <span class="text-slate-500">Th&eacute;orique</span>
              <strong>{{ formatPrice(session.solde_fermeture_theorique) }}</strong>
            </div>
            <div class="mt-2 flex justify-between">
              <span class="text-slate-500">&Eacute;cart pr&eacute;vu</span>
              <strong :class="ecartPrevu === 0 ? 'text-slate-700' : ecartPrevu > 0 ? 'text-emerald-700' : 'text-red-700'">
                {{ formatPrice(ecartPrevu) }}
              </strong>
            </div>
          </div>
        </div>
        <div class="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-xs font-black uppercase tracking-wide text-slate-500">Comptage billets / pièces</p>
              <p class="text-xs text-slate-500">Saisissez les quantités comptées, puis appliquez le total au solde réel.</p>
            </div>
            <div class="text-right">
              <span class="block text-xs text-slate-500">Total compté</span>
              <strong class="font-mono text-lg text-[color:var(--saytu-primary,#2563eb)]">{{ formatPrice(totalComptageFermeture) }}</strong>
            </div>
          </div>
          <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <label v-for="ligne in closeCashCounts" :key="ligne.valeur" class="rounded-xl bg-white p-2 text-xs font-bold text-slate-600">
              {{ formatPrice(ligne.valeur) }}
              <input v-model.number="ligne.quantite" type="number" min="0" step="1" class="input mt-1 rounded-full text-right" />
            </label>
          </div>
          <div class="mt-3 flex justify-end">
            <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" @click="appliquerComptageFermeture">
              Utiliser ce total
            </button>
          </div>
        </div>
        <form class="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-[220px_1fr_auto]" @submit.prevent="fermerCaisse">
          <input v-model.number="closeForm.solde_fermeture_reel" type="number" min="0" step="0.01" class="input" placeholder="Solde r&eacute;el" />
          <textarea v-model="closeForm.notes_fermeture" class="input" rows="1" placeholder="Note de fermeture (optionnel)"></textarea>
          <button class="btn-danger" :disabled="saving">Fermer la caisse</button>
        </form>
      </section>
    </div>

    <section
      v-if="showFacturesComptoirPanel"
      class="overflow-hidden rounded-2xl border border-[color:var(--saytu-border,#e2e8f0)] bg-[color:var(--saytu-surface,#ffffff)] shadow-sm"
    >
      <div class="flex flex-col gap-3 border-b border-[color:var(--saytu-border,#e2e8f0)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 class="font-black text-[color:var(--saytu-shell-text,#0f172a)]">Factures comptoir</h3>
          <p class="text-xs text-[color:var(--saytu-topbar-subtitle,#64748b)]">
            Ventes encaissées depuis la caisse, séparées de la facturation classique.
          </p>
        </div>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(220px,1fr)_auto_auto_auto]">
          <input
            v-model="facturesComptoirFilters.search"
            type="search"
            class="input rounded-full"
            placeholder="Rechercher facture, client..."
          />
          <input v-model="facturesComptoirFilters.date_from" type="date" class="input rounded-full" />
          <input v-model="facturesComptoirFilters.date_to" type="date" class="input rounded-full" />
          <button type="button" class="btn-secondary rounded-full px-4 py-2 text-sm" :disabled="facturesComptoirLoading" @click="loadFacturesComptoir(1)">
            {{ facturesComptoirLoading ? 'Chargement...' : 'Actualiser' }}
          </button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-[color:var(--saytu-soft,#f8fafc)] text-xs uppercase text-[color:var(--saytu-topbar-subtitle,#64748b)]">
            <tr>
              <th class="px-4 py-3 text-left">N°</th>
              <th class="px-4 py-3 text-left">Date</th>
              <th class="px-4 py-3 text-left">Client</th>
              <th class="px-4 py-3 text-left">Caisse</th>
              <th class="px-4 py-3 text-left">Paiement</th>
              <th class="px-4 py-3 text-right">Total</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[color:var(--saytu-border,#e2e8f0)]">
            <tr v-for="facture in facturesComptoir" :key="facture.id" class="text-sm">
              <td class="px-4 py-3 font-mono font-bold text-[color:var(--saytu-primary,#2563eb)]">{{ facture.numero }}</td>
              <td class="px-4 py-3 text-[color:var(--saytu-topbar-subtitle,#64748b)]">{{ formatDate(facture.date_facture) }}</td>
              <td class="px-4 py-3">
                <p class="font-semibold text-[color:var(--saytu-shell-text,#0f172a)]">{{ facture.client?.nom || 'Client comptoir' }}</p>
                <p class="text-xs text-[color:var(--saytu-topbar-subtitle,#64748b)]">{{ facture.client?.code || '-' }}</p>
              </td>
              <td class="px-4 py-3 text-[color:var(--saytu-topbar-subtitle,#64748b)]">
                <p>{{ caissierFactureComptoir(facture) }}</p>
                <p class="text-xs">{{ sessionFactureComptoir(facture) }}</p>
              </td>
              <td class="px-4 py-3 text-[color:var(--saytu-topbar-subtitle,#64748b)]">{{ modesFactureComptoir(facture) }}</td>
              <td class="px-4 py-3 text-right">
                <p class="font-mono font-black text-[color:var(--saytu-shell-text,#0f172a)]">{{ formatPrice(facture.total_ttc) }}</p>
                <p v-if="montantAvoirFacture(facture) > 0" class="text-xs font-bold text-red-600">
                  Avoirs : {{ formatPrice(montantAvoirFacture(facture)) }}
                </p>
              </td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap justify-end gap-2">
                  <button type="button" class="btn-secondary px-3 py-1.5 text-xs" @click="reimprimerFactureComptoir(facture)">
                    Ticket
                  </button>
                  <button type="button" class="btn-secondary px-3 py-1.5 text-xs" @click="ouvrirPdfFactureComptoir(facture)">
                    PDF
                  </button>
                  <button
                    type="button"
                    class="btn-danger px-3 py-1.5 text-xs"
                    :disabled="!session || remboursementFactureLoading === facture.id || factureDejaRemboursee(facture)"
                    :title="!session ? 'Ouvrez une caisse pour enregistrer le remboursement' : factureDejaRemboursee(facture) ? 'Facture déjà totalement remboursée' : 'Créer un avoir et une sortie caisse'"
                    @click="ouvrirRemboursementFacture(facture)"
                  >
                    {{ factureDejaRemboursee(facture) ? 'Remboursée' : 'Avoir' }}
                  </button>
                  <button
                    v-if="isAdmin"
                    type="button"
                    class="btn-secondary px-3 py-1.5 text-xs"
                    :disabled="!session || facture.statut === 'annulee' || montantAvoirFacture(facture) > 0"
                    title="Annulation sécurisée avec motif obligatoire"
                    @click="ouvrirAnnulationFacture(facture)"
                  >
                    {{ facture.statut === 'annulee' ? 'Annulée' : 'Annuler' }}
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="facturesComptoirLoading">
              <td colspan="7" class="px-4 py-10 text-center text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">
                Chargement des factures comptoir...
              </td>
            </tr>
            <tr v-else-if="facturesComptoir.length === 0">
              <td colspan="7" class="px-4 py-10 text-center text-sm text-[color:var(--saytu-topbar-subtitle,#64748b)]">
                Aucune facture comptoir trouvée.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="facturesComptoirMeta.last_page > 1" class="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--saytu-border,#e2e8f0)] px-4 py-3 text-sm">
        <span class="text-[color:var(--saytu-topbar-subtitle,#64748b)]">
          {{ facturesComptoirMeta.from || 0 }}-{{ facturesComptoirMeta.to || 0 }} sur {{ facturesComptoirMeta.total || 0 }}
        </span>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-secondary px-3 py-1.5 text-sm" :disabled="facturesComptoirMeta.current_page <= 1 || facturesComptoirLoading" @click="loadFacturesComptoir(facturesComptoirMeta.current_page - 1)">
            ←
          </button>
          <span class="font-semibold text-[color:var(--saytu-shell-text,#0f172a)]">
            Page {{ facturesComptoirMeta.current_page }} / {{ facturesComptoirMeta.last_page }}
          </span>
          <button type="button" class="btn-secondary px-3 py-1.5 text-sm" :disabled="facturesComptoirMeta.current_page >= facturesComptoirMeta.last_page || facturesComptoirLoading" @click="loadFacturesComptoir(facturesComptoirMeta.current_page + 1)">
            →
          </button>
        </div>
      </div>
    </section>

    <AppModal v-model="showTicketPreview" :title="ticketModalTitle" size="sm" centered>
      <div v-if="ticketPreview" class="ticket-preview-shell">
        <div class="ticket-paper">
          <div class="ticket-topline">
            <span>Ticket</span>
            <strong>{{ ticketPreview.ticket?.numero || '-' }}</strong>
          </div>

          <div class="ticket-brand">
            <div class="ticket-logo">SL</div>
            <div>
              <h3>Saytu Liggéey 2.0</h3>
              <p>{{ ticketPreview.ticket?.date || '-' }}</p>
            </div>
          </div>

          <div class="ticket-meta">
            <div>
              <span>Caissier</span>
              <strong>{{ ticketPreview.ticket?.caissier || '-' }}</strong>
            </div>
            <div v-if="ticketClientLabel">
              <span>Client</span>
              <strong>{{ ticketClientLabel }}</strong>
            </div>
            <div v-if="ticketClientPhoneLabel">
              <span>Téléphone</span>
              <strong>{{ ticketClientPhoneLabel }}</strong>
            </div>
          </div>

          <div class="ticket-divider"></div>

          <div class="space-y-2">
            <div v-for="(ligne, index) in ticketPreviewLignes" :key="`${ligne.designation}-${ligne.total_ttc}-${index}`" class="ticket-line">
              <div>
                <strong>{{ ligne.designation }}</strong>
                <span>Qté {{ Number(ligne.quantite || 0) }}</span>
              </div>
              <strong>{{ formatPrice(ligne.total_ttc) }}</strong>
            </div>
          </div>

          <div class="ticket-divider"></div>

          <div class="ticket-total">
            <span>Total</span>
            <strong>{{ formatPrice(ticketPreview.ticket?.total_ttc) }}</strong>
          </div>
          <div class="ticket-payment">
            <span>TVA caisse</span>
            <strong>0</strong>
          </div>
          <p class="ticket-tax-note">{{ ticketPreview.ticket?.mention_tva || 'Vente caisse sans TVA' }}</p>

          <div class="mt-2 space-y-1">
            <div v-for="(paiement, index) in ticketPreviewPaiements" :key="`${paiement.mode_paiement}-${paiement.montant}-${index}`" class="ticket-payment">
              <span>{{ modePaiementLabel(paiement.mode_paiement) }}</span>
              <strong>{{ formatPrice(paiement.montant) }}</strong>
            </div>
            <div v-if="Number(ticketPreview.ticket?.monnaie_rendue || 0) > 0" class="ticket-payment">
              <span>Reçu</span>
              <strong>{{ formatPrice(ticketPreview.ticket?.total_recu) }}</strong>
            </div>
            <div v-if="Number(ticketPreview.ticket?.monnaie_rendue || 0) > 0" class="ticket-payment font-black">
              <span>Monnaie rendue</span>
              <strong>{{ formatPrice(ticketPreview.ticket?.monnaie_rendue) }}</strong>
            </div>
          </div>

          <p class="ticket-thanks">Merci pour votre achat</p>
        </div>
      </div>

      <template #footer>
        <button type="button" class="btn-secondary" @click="showTicketPreview = false">Fermer</button>
        <button type="button" class="btn-primary" @click="lancerImpressionTicket">Imprimer</button>
      </template>
    </AppModal>

    <AppModal v-model="showRefundModal" title="Remboursement caisse" size="sm" centered>
      <div v-if="refundFacture" class="space-y-4">
        <div class="rounded-2xl border border-red-100 bg-red-50 p-4">
          <p class="text-xs font-black uppercase tracking-wide text-red-700">Facture comptoir</p>
          <h3 class="mt-1 text-lg font-black text-slate-950">{{ refundFacture.numero }}</h3>
          <p class="mt-1 text-sm text-slate-600">
            {{ refundFacture.client?.nom || 'Client comptoir' }} · Total {{ formatPrice(refundFacture.total_ttc) }}
          </p>
          <p v-if="montantAvoirFacture(refundFacture) > 0" class="mt-1 text-xs font-bold text-red-700">
            Déjà remboursé : {{ formatPrice(montantAvoirFacture(refundFacture)) }}
          </p>
        </div>

        <label class="field-label">
          Motif du remboursement <span class="text-red-500">*</span>
          <textarea
            v-model="refundForm.motif"
            rows="3"
            class="input mt-1"
            placeholder="Ex : retour client, erreur de vente..."
          ></textarea>
        </label>

        <label class="field-label">
          Mode de remboursement
          <select v-model="refundForm.mode_paiement" class="input mt-1 rounded-full">
            <option v-for="mode in modesPaiementDisponibles" :key="`refund-${mode.value}`" :value="mode.value">
              {{ mode.label }}
            </option>
          </select>
        </label>

        <div class="rounded-2xl border border-slate-200 bg-white p-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-black uppercase tracking-wide text-slate-500">Articles à rembourser</p>
            <button type="button" class="text-xs font-bold text-[color:var(--saytu-primary,#2563eb)] underline" @click="selectionnerToutesLesLignesRemboursement">
              Tout sélectionner
            </button>
          </div>
          <div class="mt-2 space-y-2">
            <div v-for="ligne in refundForm.lignes" :key="ligne.facture_ligne_id" class="grid grid-cols-[1fr_92px] items-center gap-2 rounded-xl bg-slate-50 p-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-bold text-slate-900">{{ ligne.designation }}</p>
                <p class="text-xs text-slate-500">
                  Vendu {{ formatQuantity(ligne.quantite_vendue) }} · Reste remboursable {{ formatQuantity(ligne.quantite_max) }}
                </p>
              </div>
              <input v-model.number="ligne.quantite" type="number" min="0" :max="ligne.quantite_max" step="0.001" class="input rounded-full text-right" @input="normaliserQuantiteRemboursement(ligne)" />
            </div>
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
            <span class="font-bold text-slate-500">Total à rembourser</span>
            <strong class="font-mono text-red-700">{{ formatPrice(totalRemboursementPreview) }}</strong>
          </div>
        </div>

        <label class="field-label">
          Référence remboursement
          <input v-model="refundForm.reference_paiement" class="input mt-1 rounded-full" placeholder="N° transaction, note interne..." />
        </label>

        <p class="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          Cette action crée un avoir, remet les produits stockés en stock, puis enregistre une sortie caisse.
        </p>
      </div>

      <template #footer>
        <button type="button" class="btn-secondary" :disabled="remboursementFactureLoading" @click="showRefundModal = false">Annuler</button>
        <button type="button" class="btn-danger" :disabled="remboursementFactureLoading || refundForm.motif.trim().length < 3 || totalRemboursementPreview <= 0" @click="rembourserFactureComptoir">
          {{ remboursementFactureLoading ? 'Remboursement...' : 'Créer l’avoir + sortie caisse' }}
        </button>
      </template>
    </AppModal>

    <AppModal v-model="showCancelModal" title="Annulation ticket caisse" size="sm" centered>
      <div v-if="cancelFacture" class="space-y-4">
        <div class="rounded-2xl border border-amber-100 bg-amber-50 p-4">
          <p class="text-xs font-black uppercase tracking-wide text-amber-700">Action sensible</p>
          <h3 class="mt-1 text-lg font-black text-slate-950">{{ cancelFacture.numero }}</h3>
          <p class="mt-1 text-sm text-slate-600">
            {{ cancelFacture.client?.nom || 'Client comptoir' }} · Total {{ formatPrice(cancelFacture.total_ttc) }}
          </p>
        </div>
        <label class="field-label">
          Motif obligatoire <span class="text-red-500">*</span>
          <textarea v-model="cancelForm.motif" rows="3" class="input mt-1" placeholder="Ex : erreur de saisie, doublon ticket..."></textarea>
        </label>
        <p class="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          L’annulation remet le stock, annule la facture et crée une sortie caisse équivalente. Si un avoir existe déjà, l’annulation est bloquée.
        </p>
      </div>

      <template #footer>
        <button type="button" class="btn-secondary" :disabled="cancelFactureLoading" @click="showCancelModal = false">Fermer</button>
        <button type="button" class="btn-danger" :disabled="cancelFactureLoading || cancelForm.motif.trim().length < 3" @click="annulerFactureComptoir">
          {{ cancelFactureLoading ? 'Annulation...' : 'Annuler le ticket' }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup>
import { usePageReactivation } from '@/composables/usePageReactivation'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppModal from '@/components/AppModal.vue'
import ClientSearchSelect from '@/components/ClientSearchSelect.vue'
import api from '@/services/api'
import { useToast } from '@/composables/useToast'
import { useAuthStore } from '@/stores/auth'
import { ouvrirPDF } from '@/services/pdf'
import { telechargerCSV } from '@/services/exports'
import { useRoute, useRouter } from 'vue-router'
import { hasAnyRole } from '@/utils/access'

const toast = useToast()
const auth = useAuthStore()
import { useAssistantTransfer } from '@/components/assistantTransfer'
import { requestConfirmation as appConfirm } from '@/composables/useConfirm'
import { saleSummary, validItem } from '@/components/retailAgent.mjs'
const route = useRoute()
const cashierRouter = useRouter()
const transfer = useAssistantTransfer()
const proposedSale = ref(null)
const agentSession = ref(null)
const saleWarning = ref('')
const checkingSale = ref(false)
const saleLocked = ref(false)
function receiveSale() {
  if (!route.query.assistantSale || route.name !== 'caisse') return
  proposedSale.value = transfer?.take('sale', route)
  if (!proposedSale.value) saleWarning.value = 'Proposition expirée. Recommencez depuis SAYTU AI.'
}
watch(() => route.query.assistantSale, receiveSale, { immediate: true })
if (transfer) watch(transfer.identity, () => {
  proposedSale.value = null
  if (agentSession.value) {
    saleLocked.value = true
    saleWarning.value = 'Accès modifié. Videz le panier et recommencez.'
  }
}, { flush: 'sync' })
const todayIso = () => new Date().toISOString().slice(0, 10)
const hardwareConfigStorageKey = 'saytu:caisse:hardware-config'
const loading = ref(false)
const saving = ref(false)
const exportLoading = ref(false)
const session = ref(null)
const mouvements = ref([])
const sessionsOuvertes = ref([])
const sessionAdminSelection = ref(null)
const mouvementsAdmin = ref([])
const mouvementsAdminLoading = ref(false)
const journalAdmin = ref([])
const produits = ref([])
const panier = ref([])
const productSearch = ref('')
const showTicketPreview = ref(false)
const ticketPreview = ref(null)
const showRefundModal = ref(false)
const refundFacture = ref(null)
const remboursementFactureLoading = ref(null)
const showCancelModal = ref(false)
const cancelFacture = ref(null)
const cancelFactureLoading = ref(false)
const clientHistory = ref([])
const clientHistoryLoading = ref(false)
const rapportCaissiers = ref([])
const rapportSummary = reactive({ tickets: 0, ventes: 0, remises: 0, remboursements: 0, annulations: 0 })
const rapportLoading = ref(false)
const auditCaisse = ref([])
const auditLoading = ref(false)
const lastScanCode = ref('')
const stats = reactive({
  sessions_ouvertes: 0,
  entrees_jour: 0,
  sorties_jour: 0,
  solde_net_jour: 0,
  ventes_par_mode: [],
  ventes_par_vendeur: [],
  ventes_par_produit: [],
  ticket_moyen_jour: 0,
  marge_estimee_jour: 0,
  remboursements_jour: 0,
  tickets_annules_jour: 0,
})
const activeCaisseTab = ref('vente')
const facturesComptoir = ref([])
const facturesComptoirLoading = ref(false)
const facturesComptoirFilters = reactive({ search: '', date_from: '', date_to: '' })
const facturesComptoirMeta = reactive({ current_page: 1, last_page: 1, total: 0, from: 0, to: 0 })

const openForm = reactive({ solde_ouverture: 0, notes_ouverture: '' })
const closeForm = reactive({ solde_fermeture_reel: 0, notes_fermeture: '' })
const refundForm = reactive({
  motif: '',
  mode_paiement: 'especes',
  reference_paiement: '',
  lignes: [],
})
const cancelForm = reactive({ motif: '' })
const closeCashCounts = reactive([10000, 5000, 2000, 1000, 500, 250, 200, 100, 50, 25, 10, 5].map(valeur => ({ valeur, quantite: 0 })))
const rapportFilters = reactive({ date_from: todayIso(), date_to: todayIso() })
const auditFilters = reactive({ date_from: todayIso(), date_to: todayIso(), search: '' })
const hardwareConfig = reactive(chargerConfigMateriel())
const movementForm = reactive({
  sens: 'entree',
  type: 'vente',
  libelle: '',
  montant: null,
  mode_paiement: 'especes',
  reference: '',
  description: '',
})
const posForm = reactive({ client_id: null, client_nom: '', client_telephone: '', mode_paiement: 'especes', reference_paiement: '', document_type: 'ticket' })
const modePaiementForm = reactive({ label: '' })
let encaissementSequence = 0
const creerEncaissement = (montant = 0, mode = 'especes') => ({
  id: ++encaissementSequence,
  mode_paiement: mode,
  montant: Number(montant || 0),
  montant_recu: Number(montant || 0),
  reference_paiement: '',
})
const encaissements = ref([creerEncaissement()])
const isAdmin = computed(() => hasAnyRole(auth.user, ['admin', 'gerant']))
const canSuperviseCaisse = computed(() => hasAnyRole(auth.user, ['admin', 'gerant', 'comptable']))
const isTouchPos = computed(() => hasAnyRole(auth.user, 'caissier'))
const facturesComptoirTotal = computed(() => Number(facturesComptoirMeta.total || facturesComptoir.value.length || 0))
const showFacturesComptoirPanel = computed(() => activeCaisseTab.value === 'factures-comptoir' && (Boolean(session.value) || isAdmin.value))
const statsVentesParMode = computed(() => Array.isArray(stats.ventes_par_mode) ? stats.ventes_par_mode.slice(0, 6) : [])
const statsVentesParVendeur = computed(() => Array.isArray(stats.ventes_par_vendeur) ? stats.ventes_par_vendeur.slice(0, 6) : [])
const statsVentesParProduit = computed(() => Array.isArray(stats.ventes_par_produit) ? stats.ventes_par_produit.slice(0, 6) : [])
const remiseMaxCaisse = computed(() => isTouchPos.value ? 10 : 100)
const summaryItems = computed(() => [
  { key: 'sessions', label: 'Actuellement ouvertes', value: stats.sessions_ouvertes, class: 'text-[color:var(--saytu-primary,#2563eb)]' },
  { key: 'jour', label: 'Ouvertes aujourd’hui · clôturées incluses', value: stats.sessions_ouvertes_jour, class: 'text-slate-800' },
  { key: 'entrees', label: 'Entrées', value: formatPrice(stats.entrees_jour), class: 'text-emerald-700' },
  { key: 'sorties', label: 'Sorties', value: formatPrice(stats.sorties_jour), class: 'text-red-700' },
  { key: 'net', label: 'Net jour', value: formatPrice(stats.solde_net_jour), class: Number(stats.solde_net_jour || 0) < 0 ? 'text-red-700' : 'text-[color:var(--saytu-primary,#2563eb)]' },
])
const rapportTotaux = computed(() => [
  { label: 'Tickets', value: rapportSummary.tickets || 0 },
  { label: 'Ventes', value: formatPrice(rapportSummary.ventes) },
  { label: 'Remises', value: formatPrice(rapportSummary.remises) },
  { label: 'Rembours.', value: formatPrice(rapportSummary.remboursements) },
  { label: 'Annulations', value: rapportSummary.annulations || 0 },
])
const caisseTabs = computed(() => [
  { key: 'vente', label: 'Vente rapide', badge: panier.value.length ? `${panier.value.length}` : '' },
  { key: 'mouvements', label: 'Mouvements', badge: '' },
  { key: 'historique', label: 'Historique', badge: mouvements.value.length ? `${mouvements.value.length}` : '' },
  { key: 'factures-comptoir', label: 'Factures comptoir', badge: facturesComptoirTotal.value ? `${facturesComptoirTotal.value}` : '' },
  { key: 'materiel', label: 'Matériel', badge: hardwareConfig.captureScanner ? 'scan' : '' },
  ...(canSuperviseCaisse.value ? [
    { key: 'rapports', label: 'Rapports caissiers', badge: rapportCaissiers.value.length ? `${rapportCaissiers.value.length}` : '' },
    { key: 'audit', label: 'Audit caisse', badge: auditCaisse.value.length ? `${auditCaisse.value.length}` : '' },
  ] : []),
  { key: 'cloture', label: 'Clôture', badge: '' },
])
const customPaymentModesStorageKey = 'saytu:caisse:modes-paiement-personnalises'
const quickPaymentModesStorageKey = 'saytu:caisse:modes-paiement-rapides'
const modesPaiementBase = [
  { value: 'especes', label: 'Espèces' },
  { value: 'wave', label: 'Wave' },
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'carte_bancaire', label: 'Carte' },
  { value: 'cheque', label: 'Chèque' },
  { value: 'virement', label: 'Virement' },
  { value: 'mobile_money', label: 'Mobile Money' },
  { value: 'free_money', label: 'Free Money' },
  { value: 'compensation', label: 'Compensation' },
  { value: 'autre', label: 'Autre' },
]
const modesPaiementPersonnalises = ref(chargerModesPaiementPersonnalises())
const modesPaiementRapidesCodes = ref(chargerModesPaiementRapides())
const modesPaiementDisponibles = computed(() => {
  const seen = new Set()
  return [...modesPaiementBase, ...modesPaiementPersonnalises.value]
    .filter((mode) => {
      if (!mode?.value || seen.has(mode.value)) return false
      seen.add(mode.value)
      return true
    })
})
const modesPaiementRapides = computed(() => normaliserModesPaiementRapides(modesPaiementRapidesCodes.value)
  .map(value => modesPaiementDisponibles.value.find(mode => mode.value === value))
  .filter(Boolean))
const modesPaiementSecondaires = computed(() => {
  const rapides = new Set(modesPaiementRapides.value.map(mode => mode.value))
  return modesPaiementDisponibles.value.filter(mode => !rapides.has(mode.value))
})

const ecartPrevu = computed(() => {
  return Number(closeForm.solde_fermeture_reel || 0) - Number(session.value.solde_fermeture_theorique || 0)
})

const totauxPanier = computed(() => {
  return panier.value.reduce((acc, ligne) => {
    const quantite = Number(ligne.quantite || 0)
    const ht = quantite * Number(ligne.prix_ht || 0)
    const htRemise = ht * (1 - Number(ligne.remise_pourcent || 0) / 100)
    acc.ht += htRemise
    acc.tva += 0
    acc.ttc += htRemise
    return acc
  }, { ht: 0, tva: 0, ttc: 0 })
})

const totalEncaissements = computed(() => {
  return encaissements.value.reduce((total, item) => total + Number(item.montant || 0), 0)
})

const isPaiementFractionne = computed(() => encaissements.value.length > 1)

const ecartEncaissement = computed(() => {
  return Number(totauxPanier.value.ttc || 0) - totalEncaissements.value
})

const resteAEncaisser = computed(() => {
  return Math.max(ecartEncaissement.value, 0)
})

const excedentEncaissement = computed(() => {
  return Math.max(-ecartEncaissement.value, 0)
})

const totalRemboursementPreview = computed(() => {
  return refundForm.lignes.reduce((total, ligne) => {
    const quantite = Math.min(Math.max(Number(ligne.quantite || 0), 0), Number(ligne.quantite_max || 0))
    return total + quantite * Number(ligne.prix_unitaire_net || 0)
  }, 0)
})

const totalComptageFermeture = computed(() => {
  return closeCashCounts.reduce((total, ligne) => total + Number(ligne.valeur || 0) * Number(ligne.quantite || 0), 0)
})

const monnaieARendre = computed(() => {
  return encaissements.value.reduce((total, item) => {
    if (item.mode_paiement !== 'especes') return total
    return total + Math.max(Number(item.montant_recu || 0) - Number(item.montant || 0), 0)
  }, 0)
})

const ticketModalTitle = computed(() => {
  const numero = ticketPreview.value?.ticket?.numero
  return numero ? `Aperçu ticket ${numero}` : 'Aperçu ticket'
})

const ticketPreviewLignes = computed(() => extraireLignesTicket(ticketPreview.value))
const ticketPreviewPaiements = computed(() => extrairePaiementsTicket(ticketPreview.value))
const ticketClientLabel = computed(() => {
  const data = ticketPreview.value
  return data?.facture?.client?.nom || data?.facture?.client_nom || data?.ticket?.client_nom || ''
})
const ticketClientPhoneLabel = computed(() => {
  const data = ticketPreview.value
  return data?.facture?.client?.telephone || data?.facture?.client?.mobile || data?.ticket?.client_telephone || ''
})

watch(() => totauxPanier.value.ttc, (nouveauTotal, ancienTotal) => {
  if (encaissements.value.length !== 1) return
  const item = encaissements.value[0]
  if (Number(item.montant || 0) === Number(ancienTotal || 0) || Number(item.montant || 0) === 0) {
    item.montant = Number(nouveauTotal || 0)
    if (item.mode_paiement === 'especes') item.montant_recu = Number(nouveauTotal || 0)
  }
})

function syncCaisseTabFromRoute() {
  const tab = typeof route.query.tab === 'string' ? route.query.tab : ''
  if (['vente', 'mouvements', 'historique', 'factures-comptoir', 'materiel', 'rapports', 'audit', 'cloture'].includes(tab)) {
    activeCaisseTab.value = tab
  }
}

watch(() => route.query.tab, () => syncCaisseTabFromRoute(), { immediate: true })

watch(activeCaisseTab, (tab) => {
  if (tab === 'factures-comptoir') {
    loadFacturesComptoir(1).catch(() => toast.error('Erreur de chargement des factures comptoir'))
  }
  if (tab === 'rapports' && canSuperviseCaisse.value) {
    loadRapportCaissiers().catch(() => toast.error('Erreur de chargement du rapport caisse'))
  }
  if (tab === 'audit' && canSuperviseCaisse.value) {
    loadAuditCaisse().catch(() => toast.error('Erreur de chargement de l’audit caisse'))
  }
})

function chargerConfigMateriel() {
  const defaults = {
    ticketWidth: '80',
    autoPrint: false,
    captureScanner: true,
    scanMinLength: 4,
    openDrawerAfterSale: false,
    drawerMode: 'print',
  }

  if (typeof window === 'undefined') return defaults

  try {
    return { ...defaults, ...(JSON.parse(window.localStorage.getItem(hardwareConfigStorageKey) || '{}') || {}) }
  } catch (e) {
    return defaults
  }
}

function sauvegarderConfigMateriel() {
  hardwareConfig.scanMinLength = Math.min(Math.max(Number(hardwareConfig.scanMinLength || 4), 3), 30)
  if (typeof window === 'undefined') return
  window.localStorage.setItem(hardwareConfigStorageKey, JSON.stringify({ ...hardwareConfig }))
}

function chargerModesPaiementPersonnalises() {
  if (typeof window === 'undefined') return []

  try {
    const parsed = JSON.parse(window.localStorage.getItem(customPaymentModesStorageKey) || '[]')
    if (!Array.isArray(parsed)) return []

    return parsed
      .map((mode) => ({
        value: String(mode?.value || '').trim(),
        label: String(mode?.label || '').trim(),
      }))
      .filter((mode) => mode.value && mode.label)
  } catch (e) {
    return []
  }
}

function sauvegarderModesPaiementPersonnalises() {
  if (typeof window === 'undefined') return

  window.localStorage.setItem(customPaymentModesStorageKey, JSON.stringify(modesPaiementPersonnalises.value))
}

function chargerModesPaiementRapides() {
  if (typeof window === 'undefined') return modesPaiementBase.slice(0, 4).map(mode => mode.value)

  try {
    const parsed = JSON.parse(window.localStorage.getItem(quickPaymentModesStorageKey) || '[]')
    return Array.isArray(parsed) && parsed.length
      ? parsed.map(mode => String(mode || '').trim()).filter(Boolean)
      : modesPaiementBase.slice(0, 4).map(mode => mode.value)
  } catch (e) {
    return modesPaiementBase.slice(0, 4).map(mode => mode.value)
  }
}

function sauvegarderModesPaiementRapides() {
  if (typeof window === 'undefined') return

  window.localStorage.setItem(quickPaymentModesStorageKey, JSON.stringify(modesPaiementRapidesCodes.value))
}

function normaliserModesPaiementRapides(codes = []) {
  const disponibles = modesPaiementDisponibles.value.map(mode => mode.value)
  const defaults = modesPaiementBase.slice(0, 4).map(mode => mode.value)
  const rapides = []

  ;[...codes, ...defaults, ...disponibles].forEach((value) => {
    if (rapides.length >= 4) return
    if (!value || !disponibles.includes(value) || rapides.includes(value)) return
    rapides.push(value)
  })

  return rapides
}

function appliquerPayloadModesPaiement(data) {
  if (Array.isArray(data?.personnalises)) {
    modesPaiementPersonnalises.value = data.personnalises
    sauvegarderModesPaiementPersonnalises()
  }

  if (Array.isArray(data?.rapides)) {
    modesPaiementRapidesCodes.value = normaliserModesPaiementRapides(data.rapides)
    sauvegarderModesPaiementRapides()
  } else {
    modesPaiementRapidesCodes.value = normaliserModesPaiementRapides(modesPaiementRapidesCodes.value)
    sauvegarderModesPaiementRapides()
  }
}

async function chargerModesPaiementServeur() {
  try {
    const { data } = await api.get('/caisse/modes-paiement')
    appliquerPayloadModesPaiement(data)
  } catch (e) {
    // Le cache local garde la caisse utilisable si l'API n'est pas encore migrée.
  }
}

function modePaiementRapideDejaSelectionne(value, index) {
  return normaliserModesPaiementRapides(modesPaiementRapidesCodes.value)
    .some((selected, selectedIndex) => selected === value && selectedIndex !== index)
}

async function changerModePaiementRapide(index, value) {
  if (!value || modePaiementRapideDejaSelectionne(value, index)) {
    toast.error('Ce moyen est déjà utilisé dans les 4 boutons rapides.')
    return
  }

  const rapides = normaliserModesPaiementRapides(modesPaiementRapidesCodes.value)
  rapides[index] = value
  modesPaiementRapidesCodes.value = normaliserModesPaiementRapides(rapides)
  sauvegarderModesPaiementRapides()

  try {
    const { data } = await api.put('/caisse/modes-paiement/rapides', {
      modes: modesPaiementRapidesCodes.value,
    })
    appliquerPayloadModesPaiement(data)
    toast.success('Boutons rapides mis à jour.')
  } catch (e) {
    toast.error(e.response?.data?.message || 'Raccourcis enregistrés sur ce poste uniquement.')
  }
}

function slugModePaiement(label) {
  const normalized = String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

  return (normalized || 'paiement').slice(0, 30)
}

function valeurModePaiementDisponible(label) {
  const existing = new Set(modesPaiementDisponibles.value.map(mode => mode.value))
  const base = slugModePaiement(label)
  let value = base
  let counter = 2

  while (existing.has(value)) {
    const suffix = `_${counter}`
    value = `${base.slice(0, Math.max(1, 30 - suffix.length))}${suffix}`
    counter += 1
  }

  return value
}

async function ajouterModePaiement() {
  const label = modePaiementForm.label.trim()
  if (!label) {
    toast.error('Renseignez le nom du moyen de paiement.')
    return
  }

  const existing = modesPaiementDisponibles.value.find(mode => mode.label.toLowerCase() === label.toLowerCase())
  if (existing) {
    if (encaissements.value[0]) encaissements.value[0].mode_paiement = existing.value
    modePaiementForm.label = ''
    toast.success('Moyen de paiement déjà disponible.')
    return
  }

  let mode = {
    value: valeurModePaiementDisponible(label),
    label,
  }

  try {
    const { data } = await api.post('/caisse/modes-paiement', { label })
    appliquerPayloadModesPaiement(data)
    if (data.mode?.value) {
      mode = data.mode
    }
  } catch (e) {
    modesPaiementPersonnalises.value = [...modesPaiementPersonnalises.value, mode]
    sauvegarderModesPaiementPersonnalises()
  }

  if (!modesPaiementPersonnalises.value.some(item => item.value === mode.value) && !modesPaiementBase.some(item => item.value === mode.value)) {
    modesPaiementPersonnalises.value = [...modesPaiementPersonnalises.value, mode]
    sauvegarderModesPaiementPersonnalises()
  }

  if (encaissements.value[0]) encaissements.value[0].mode_paiement = mode.value
  modePaiementForm.label = ''
  toast.success('Moyen de paiement ajouté.')
}

async function supprimerModePaiement(value) {
  modesPaiementPersonnalises.value = modesPaiementPersonnalises.value.filter(mode => mode.value !== value)
  modesPaiementRapidesCodes.value = normaliserModesPaiementRapides(modesPaiementRapidesCodes.value.filter(mode => mode !== value))
  sauvegarderModesPaiementPersonnalises()
  sauvegarderModesPaiementRapides()

  encaissements.value.forEach((encaissement) => {
    if (encaissement.mode_paiement === value) {
      encaissement.mode_paiement = 'especes'
      encaissement.reference_paiement = ''
      encaissement.montant_recu = Number(encaissement.montant || 0)
    }
  })

  if (movementForm.mode_paiement === value) {
    movementForm.mode_paiement = 'especes'
  }

  try {
    const { data } = await api.delete(`/caisse/modes-paiement/${encodeURIComponent(value)}`)
    appliquerPayloadModesPaiement(data)
  } catch (e) {
    // La suppression locale suffit pour ne plus proposer le mode sur ce poste.
  }

  toast.success('Moyen de paiement retiré de cette caisse.')
}

// Ignore les réponses tardives quand une nouvelle ouverture ou clôture a relancé la lecture.
let versionCaisse = 0
async function loadCaisse() {
  const version = ++versionCaisse
  stats.disponible = false
  loading.value = true
  try {
    const { data } = await api.get('/caisse/active')
    if (version !== versionCaisse) return
    session.value = data.session
    Object.assign(stats, data.stats || {})
    if (session.value) {
      closeForm.solde_fermeture_reel = Number(session.value.solde_fermeture_theorique || 0)
    } else {
      closeForm.solde_fermeture_reel = 0
    }
  } catch (e) {
    if (version !== versionCaisse) return
    toast.error('Erreur de chargement de la caisse')
  } finally {
    if (version === versionCaisse) loading.value = false
  }

  if (isAdmin.value) {
    loadVueAdmin().catch(() => toast.error('Erreur de chargement de la vue administrateur caisse'))
  }

  if (session.value) {
    loadMouvements().catch(() => toast.error('Erreur de chargement des mouvements de caisse'))
    loadProduits().catch(() => toast.error('Erreur de chargement des produits caisse'))
  }

  if (showFacturesComptoirPanel.value) {
    loadFacturesComptoir().catch(() => toast.error('Erreur de chargement des factures comptoir'))
  }
}

async function loadVueAdmin() {
  const { data } = await api.get('/caisse/sessions', {
    params: { per_page: 100 },
  })
  sessionsOuvertes.value = data.data || []
  await loadJournalAdmin()

  if (!sessionAdminSelection.value && sessionsOuvertes.value.length > 0) {
    selectionnerSessionAdmin(sessionsOuvertes.value[0]).catch(() => toast.error('Erreur de chargement des mouvements de caisse'))
    return
  }

  if (sessionAdminSelection.value) {
    const fresh = sessionsOuvertes.value.find(s => s.id === sessionAdminSelection.value.id)
    if (fresh) {
      sessionAdminSelection.value = fresh
      loadMouvementsAdmin(fresh.id).catch(() => toast.error('Erreur de chargement des mouvements de caisse'))
    } else {
      sessionAdminSelection.value = null
      mouvementsAdmin.value = []
    }
  }
}

async function loadJournalAdmin() {
  const { data } = await api.get('/caisse/journal', {
    params: { per_page: 40 },
  })
  journalAdmin.value = data.data || []
}

async function loadRapportCaissiers() {
  rapportLoading.value = true
  try {
    const { data } = await api.get('/caisse/rapport-caissiers', {
      params: {
        date_from: rapportFilters.date_from || undefined,
        date_to: rapportFilters.date_to || undefined,
      },
    })
    rapportCaissiers.value = Array.isArray(data.data) ? data.data : []
    Object.assign(rapportSummary, {
      tickets: Number(data.totaux?.tickets || 0),
      ventes: Number(data.totaux?.ventes || 0),
      remises: Number(data.totaux?.remises || 0),
      remboursements: Number(data.totaux?.remboursements || 0),
      annulations: Number(data.totaux?.annulations || 0),
    })
  } finally {
    rapportLoading.value = false
  }
}

async function loadAuditCaisse() {
  auditLoading.value = true
  try {
    const { data } = await api.get('/caisse/audit', {
      params: {
        date_from: auditFilters.date_from || undefined,
        date_to: auditFilters.date_to || undefined,
        search: auditFilters.search || undefined,
        per_page: 100,
      },
    })
    auditCaisse.value = Array.isArray(data.data) ? data.data : []
  } finally {
    auditLoading.value = false
  }
}

async function exporterSessionsCSV() {
  exportLoading.value = true
  try {
    await telechargerCSV('/exports/caisse-sessions', {}, 'sessions_caisse.csv')
    toast.success('Export des sessions de caisse téléchargé.')
  } catch (e) {
    toast.error('Export impossible pour le moment.')
  } finally {
    exportLoading.value = false
  }
}

async function exporterMouvementsCSV(sessionId = null) {
  exportLoading.value = true
  try {
    await telechargerCSV('/exports/caisse-mouvements', {
      session_id: sessionId || undefined,
    }, 'journal_caisse.csv')
    toast.success('Export du journal de caisse téléchargé.')
  } catch (e) {
    toast.error('Export impossible pour le moment.')
  } finally {
    exportLoading.value = false
  }
}

async function selectionnerSessionAdmin(caisseSession) {
  sessionAdminSelection.value = caisseSession
  await loadMouvementsAdmin(caisseSession.id)
}

async function loadMouvementsAdmin(sessionId) {
  mouvementsAdminLoading.value = true
  try {
    const { data } = await api.get(`/caisse/sessions/${sessionId}/mouvements`, {
      params: { per_page: 100 },
    })
    mouvementsAdmin.value = data.data || []
  } finally {
    mouvementsAdminLoading.value = false
  }
}

let productTimer = null
watch(productSearch, () => {
  clearTimeout(productTimer)
  productTimer = setTimeout(loadProduits, 250)
})

let facturesComptoirTimer = null
watch(() => facturesComptoirFilters.search, () => {
  if (!showFacturesComptoirPanel.value) return
  clearTimeout(facturesComptoirTimer)
  facturesComptoirTimer = setTimeout(() => loadFacturesComptoir(1), 300)
})

async function loadProduits() {
  const { data } = await api.get('/caisse/produits', {
    params: { search: productSearch.value || undefined },
  })
  produits.value = data
}

function prixCaisse(produit) {
  return Number(produit.prix_vente_ht || 0)
}

function stockDisponible(produit) {
  return Number(produit.stock_disponible || 0)
}

function productStockManaged(produit) {
  return produit?.type === 'produit' && (produit.gere_stock === true || produit.gere_stock === 1 || produit.gere_stock === '1')
}

function ajouterPremierProduit() {
  if (produits.value.length > 0) ajouterAuPanier(produits.value[0])
}

async function ajouterProduitDepuisRecherche() {
  const term = String(productSearch.value || '').trim()
  if (!term) {
    ajouterPremierProduit()
    return
  }

  try {
    const { data } = await api.get('/caisse/produits', { params: { search: term } })
    const liste = Array.isArray(data) ? data : []
    produits.value = liste
    const normalized = term.toLowerCase()
    const exact = liste.find(p => String(p.code_barre || '').toLowerCase() === normalized || String(p.reference || '').toLowerCase() === normalized)
    const produit = exact || liste[0]
    if (!produit) {
      toast.error('Aucun produit trouvé pour cette recherche.')
      return
    }
    ajouterAuPanier(produit)
    if (exact) productSearch.value = ''
  } catch (e) {
    toast.error('Recherche produit impossible.')
  }
}

let scannerBuffer = ''
let lastScannerAt = 0
let scannerResetTimer = null

function handleGlobalScannerKeydown(event) {
  if (cashierRouter.currentRoute.value.name !== 'caisse' || saving.value || checkingSale.value || !hardwareConfig.captureScanner || activeCaisseTab.value !== 'vente') return
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
  if (showTicketPreview.value || showRefundModal.value || showCancelModal.value) return

  const now = Date.now()
  if (now - lastScannerAt > 90) scannerBuffer = ''
  lastScannerAt = now

  if (event.key === 'Enter') {
    const code = scannerBuffer.trim()
    scannerBuffer = ''
    if (code.length >= Number(hardwareConfig.scanMinLength || 4)) {
      event.preventDefault()
      traiterScanCode(code)
    }
    return
  }

  if (event.key.length !== 1) return
  scannerBuffer += event.key
  clearTimeout(scannerResetTimer)
  scannerResetTimer = setTimeout(() => {
    scannerBuffer = ''
  }, 180)
}

async function traiterScanCode(code) {
  lastScanCode.value = code
  productSearch.value = code
  await ajouterProduitDepuisRecherche()
}

function ajouterAuPanier(produit) {
  const gereStock = productStockManaged(produit)
  if (gereStock && stockDisponible(produit) <= 0) {
    toast.error(`Stock insuffisant pour ${produit.libelle || 'ce produit'}`)
    return
  }

  const existante = panier.value.find(l => l.produit_id === produit.id)
  if (existante) {
    if (gereStock && existante.quantite + 1 > stockDisponible(produit)) {
      toast.error(`Quantité supérieure au stock disponible pour ${produit.libelle || 'ce produit'}`)
      return
    }
    existante.quantite += 1
    return
  }

  panier.value.push({
    produit_id: produit.id,
    reference: produit.reference,
    libelle: produit.libelle,
    type: produit.type || 'produit',
    gere_stock: gereStock,
    stock_disponible: stockDisponible(produit),
    quantite: 1,
    prix_ht: Number(produit.prix_vente_ht || 0),
    prix_ttc: prixCaisse(produit),
    taux_tva: 0,
    remise_pourcent: 0,
  })
}

function incrementerLigne(ligne) {
  if (productStockManaged(ligne) && Number(ligne.quantite || 0) + 1 > stockDisponible(ligne)) {
    toast.error(`Quantité supérieure au stock disponible pour ${ligne.libelle || 'ce produit'}`)
    return
  }

  ligne.quantite = Number(ligne.quantite || 0) + 1
}

function decrementerLigne(ligne) {
  const prochaineQuantite = Number(ligne.quantite || 0) - 1
  if (prochaineQuantite <= 0) {
    retirerDuPanier(ligne.produit_id)
    return
  }
  ligne.quantite = prochaineQuantite
}

function retirerDuPanier(produitId) {
  panier.value = panier.value.filter(l => l.produit_id !== produitId)
}

watch(() => panier.value.length, count => {
  if (!count && agentSession.value && !saving.value) {
    agentSession.value = null
    saleLocked.value = false
    reinitialiserEncaissements()
  }
})
function viderPanier() {
  panier.value = []
}

function ajouterEncaissement() {
  const reste = Math.max(Number(totauxPanier.value.ttc || 0) - totalEncaissements.value, 0)
  encaissements.value.push(creerEncaissement(reste, 'wave'))
}

function retirerEncaissement(index) {
  encaissements.value.splice(index, 1)
  if (encaissements.value.length === 0) {
    encaissements.value.push(creerEncaissement(totauxPanier.value.ttc))
  }
}

function completerEncaissement(index) {
  const item = encaissements.value[index]
  const autresPaiements = encaissements.value.reduce((total, paiement, paiementIndex) => {
    return paiementIndex === index ? total : total + Number(paiement.montant || 0)
  }, 0)
  const solde = Math.max(Number(totauxPanier.value.ttc || 0) - autresPaiements, 0)
  item.montant = solde
  if (item.mode_paiement === 'especes' && Number(item.montant_recu || 0) < solde) {
    item.montant_recu = solde
  }
}

function reinitialiserEncaissements() {
  encaissements.value = [creerEncaissement(totauxPanier.value.ttc)]
}

function appliquerRemiseGlobale() {
  let remise = Number(panier.value[0]?.remise_pourcent || 0)
  if (remise > remiseMaxCaisse.value) {
    remise = remiseMaxCaisse.value
    panier.value[0].remise_pourcent = remise
    toast.error(`Remise limitée à ${remiseMaxCaisse.value}% pour ce profil.`)
  }
  if (remise < 0) {
    remise = 0
    panier.value[0].remise_pourcent = 0
  }
  panier.value.forEach((ligne) => {
    ligne.remise_pourcent = remise
  })
}

function selectionnerClientCaisse(client) {
  if (!client?.id) return

  posForm.client_id = Number(client.id)
  posForm.client_nom = client.nom || ''
  posForm.client_telephone = client.telephone || client.mobile || ''
  loadHistoriqueClientCaisse(posForm.client_id).catch(() => {
    clientHistory.value = []
  })
}

function effacerClientSelectionne() {
  posForm.client_id = null
  clientHistory.value = []
}

async function loadHistoriqueClientCaisse(clientId) {
  if (!clientId) return
  clientHistoryLoading.value = true
  try {
    const { data } = await api.get(`/caisse/clients/${clientId}/historique`)
    clientHistory.value = data.factures || []
  } finally {
    clientHistoryLoading.value = false
  }
}

function imageProduit(produit) {
  const image = produit?.image_url || produit?.image || produit?.photo_url || produit?.photo || produit?.image_path || produit?.photo_path
  if (!image) return ''
  if (String(image).startsWith('http') || String(image).startsWith('data:')) return image
  return String(image).startsWith('/') ? image : `/${image}`
}

function productTypeLabel(type) {
  return {
    produit: 'Produit',
    service: 'Service',
    pack: 'Pack',
  }[type] || 'Produit'
}

function productTypeBadgeClass(type) {
  return {
    produit: 'rounded-full bg-blue-50 px-2 py-0.5 font-bold text-blue-700',
    service: 'rounded-full bg-purple-50 px-2 py-0.5 font-bold text-purple-700',
    pack: 'rounded-full bg-cyan-100 px-2 py-0.5 font-bold text-cyan-700',
  }[type] || 'rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-600'
}

function totalLigne(ligne) {
  const ht = Number(ligne.quantite || 0) * Number(ligne.prix_ht || 0)
  const htRemise = ht * (1 - Number(ligne.remise_pourcent || 0) / 100)
  return htRemise
}

async function checkSaleItem(id, reference, libelle, price, quantity) {
  const { data } = await api.get('/caisse/produits', { params: { search: reference || libelle } })
  const item = data.find(p => p.id === id)
  if (!validItem(item, quantity) || item.libelle !== libelle || Number(item.prix_vente_ht) !== price) {
    throw new Error('Article, prix ou stock modifié. Reprenez la vente.')
  }
  return item
}

async function applySale() {
  const draft = proposedSale.value
  const id = session.value?.id
  if (!id || !draft || saving.value || checkingSale.value || saleLocked.value || panier.value.length) return
  checkingSale.value = true
  saleWarning.value = ''
  try {
    const p = draft.product
    const item = await checkSaleItem(p.id, p.reference, p.libelle, p.price, draft.value)
    if (session.value?.id !== id || panier.value.length || proposedSale.value !== draft || saving.value) return
    if (posForm.client_id || posForm.client_nom || posForm.client_telephone || posForm.document_type !== 'ticket' ||
        encaissements.value.length !== 1 || encaissements.value[0].reference_paiement || Number(encaissements.value[0].montant)) {
      saleWarning.value = 'Une saisie est déjà en cours. Terminez-la avant d’ajouter cette proposition.'
      return
    }
    ajouterAuPanier(item)
    if (!panier.value.length) return
    panier.value[0].quantite = draft.value
    encaissements.value = [creerEncaissement(totauxPanier.value.ttc, draft.mode)]
    agentSession.value = id
    proposedSale.value = null
    activeCaisseTab.value = 'vente'
  } catch {
    saleWarning.value = 'Vérification impossible. Contrôlez le prix, le stock et la référence.'
  } finally { checkingSale.value = false }
}

async function encaisserVente() {
  if (saving.value || checkingSale.value || saleLocked.value || !panier.value.length) return
  let submitted = false
  if (posForm.document_type === 'facture' && !posForm.client_nom.trim()) {
    toast.error('Renseignez le nom du client pour generer une facture')
    return
  }

  if (Math.abs(Number(totauxPanier.value.ttc || 0) - totalEncaissements.value) > 0.01) {
    toast.error('Répartissez exactement le total du ticket entre les moyens de paiement.')
    return
  }

  saving.value = true
  try {
    if (agentSession.value) {
      const snapshot = () => JSON.stringify([panier.value, encaissements.value, posForm, session.value?.id])
      const previous = snapshot()
      const { data } = await api.get('/caisse/active')
      if (!data.session?.id || data.session.id !== agentSession.value || session.value?.id !== agentSession.value) {
        return toast.error('Session modifiée. Reprenez la vente.')
      }
      try {
        for (const row of [...panier.value]) {
          await checkSaleItem(row.produit_id, row.reference, row.libelle, row.prix_ht, row.quantite)
        }
      } catch { return toast.error('Vérifiez le stock et les prix avant de reprendre la vente.') }
      if (saleLocked.value || cashierRouter.currentRoute.value.name !== 'caisse' || snapshot() !== previous || activeCaisseTab.value !== 'vente') return toast.error('Panier modifié. Vérifiez à nouveau.')
      if (!await appConfirm(saleSummary(panier.value, encaissements.value, totauxPanier.value.ttc,
        posForm.client_nom, data.session.reference, modePaiementLabel))) return
      if (saleLocked.value || cashierRouter.currentRoute.value.name !== 'caisse' || snapshot() !== previous ||
          activeCaisseTab.value !== 'vente' || data.session.id !== session.value?.id) return toast.error('La vente a changé. Vérifiez à nouveau.')
    }
    const premierPaiement = encaissements.value[0]
    submitted = true
    const { data } = await api.post('/caisse/vente', {
      client_id: posForm.client_id || undefined,
      client_nom: posForm.client_nom.trim() || undefined,
      client_telephone: posForm.client_telephone.trim() || undefined,
      mode_paiement: premierPaiement.mode_paiement,
      reference_paiement: premierPaiement.reference_paiement || undefined,
      paiements: encaissements.value.map(item => ({
        mode_paiement: item.mode_paiement,
        montant: Number(item.montant || 0),
        montant_recu: item.mode_paiement === 'especes' ? Number(item.montant_recu || item.montant || 0) : Number(item.montant || 0),
        reference_paiement: item.reference_paiement || undefined,
      })),
      lignes: panier.value.map(l => ({
        produit_id: l.produit_id,
        quantite: l.quantite,
        remise_pourcent: l.remise_pourcent || 0,
      })),
    })
    if (agentSession.value) {
      saleLocked.value = true
      saleWarning.value = 'Vente enregistrée. Vérifiez le journal avant toute nouvelle saisie.'
    }
    toast.success(`Vente ${data.ticket.numero} encaissee`)
    if (posForm.document_type === 'facture') {
      if (data.facture?.id) {
        await ouvrirPDF(`/caisse/factures/${data.facture.id}/pdf`, `${data.facture.numero}.pdf`)
      }
    } else {
      if (hardwareConfig.autoPrint) {
        imprimerTicket(data)
      } else {
        afficherTicket(data)
      }
      if (hardwareConfig.openDrawerAfterSale && encaissements.value.some(item => item.mode_paiement === 'especes')) {
        ouvrirTiroirCaisse(false).catch(() => toast.error('Ouverture tiroir impossible. Vérifiez la configuration matériel.'))
      }
    }
    viderPanier()
    if (agentSession.value) {
      agentSession.value = null
      saleLocked.value = false
      saleWarning.value = ''
    }
    Object.assign(posForm, { client_id: null, client_nom: '', client_telephone: '', mode_paiement: 'especes', reference_paiement: '', document_type: 'ticket' })
    reinitialiserEncaissements()
    await loadCaisse()
  } catch (e) {
    if (agentSession.value && submitted && e.response?.status !== 422) {
      saleLocked.value = true
      saleWarning.value = 'Vérifiez le journal avant de recommencer. Videz ce panier pour sortir de la préparation.'
    }
    toast.error(e.response?.data?.errors?.stock?.[0] || e.response?.data?.errors?.caisse?.[0] || e.response?.data?.message || 'Vente impossible')
  } finally {
    saving.value = false
  }
}

function afficherTicket(data) {
  ticketPreview.value = data
  showTicketPreview.value = true
}

function extraireLignesTicket(data) {
  return data?.facture?.lignes || []
}

function extrairePaiementsTicket(data) {
  const paiements = data?.ticket?.paiements || []
  if (paiements.length) return paiements
  if (!data?.ticket?.mode_paiement) return []
  return [{
    mode_paiement: data.ticket.mode_paiement,
    montant: Number(data.ticket.total_ttc || 0),
  }]
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }[char]))
}

function lancerImpressionTicket() {
  if (imprimerTicket(ticketPreview.value)) {
    showTicketPreview.value = false
  }
}

function imprimerTicket(data = ticketPreview.value) {
  if (!data?.ticket) return false
  const lignes = extraireLignesTicket(data)
  const paiements = extrairePaiementsTicket(data)
  const client = data?.facture?.client?.nom || data?.facture?.client_nom || data?.ticket?.client_nom || ''
  const clientTelephone = data?.facture?.client?.telephone || data?.facture?.client?.mobile || data?.ticket?.client_telephone || ''
  const largeurTicket = Number(hardwareConfig.ticketWidth || 80)
  const largeurContenu = Math.max(46, largeurTicket - 8)
  const html = `
    <html>
      <head>
        <title>Ticket ${escapeHtml(data.ticket.numero)}</title>
        <style>
          @page { size: ${largeurTicket}mm auto; margin: 4mm; }
          * { box-sizing: border-box; }
          body { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; width: ${largeurContenu}mm; margin: 0 auto; color: #111; font-size: 11px; }
          h1 { font-size: 14px; text-align: center; margin: 6px 0 4px; letter-spacing: .06em; text-transform: uppercase; }
          .center { text-align: center; }
          .line { border-top: 1px dashed #111; margin: 6px 0; }
          .row { display: flex; justify-content: space-between; gap: 6px; margin: 3px 0; }
          .row span { overflow-wrap: anywhere; }
          .total { font-weight: 900; font-size: 14px; }
          .cut { margin-top: 10mm; }
          small { color: #444; }
        </style>
      </head>
      <body>
        <h1>Saytu Liggéey 2.0</h1>
        <div class="center"><small>Ticket ${escapeHtml(data.ticket.numero)}</small></div>
        <div class="center"><small>${escapeHtml(data.ticket.date)} - ${escapeHtml(data.ticket.caissier)}</small></div>
        ${client ? `<div class="center"><small>Client : ${escapeHtml(client)}</small></div>` : ''}
        ${clientTelephone ? `<div class="center"><small>Tél : ${escapeHtml(clientTelephone)}</small></div>` : ''}
        <div class="line"></div>
        ${lignes.map(l => `
          <div class="row">
            <span>${escapeHtml(l.designation)} x ${Number(l.quantite)}</span>
            <strong>${formatPrice(l.total_ttc)}</strong>
          </div>
        `).join('')}
        <div class="line"></div>
        <div class="row total"><span>Total</span><strong>${formatPrice(data.ticket.total_ttc)}</strong></div>
        <div class="row"><span>TVA caisse</span><strong>0</strong></div>
        <div class="center"><small>${escapeHtml(data.ticket.mention_tva || 'Vente caisse sans TVA')}</small></div>
        ${paiements.map(p => `<div class="row"><span>${escapeHtml(modePaiementLabel(p.mode_paiement))}</span><strong>${formatPrice(p.montant)}</strong></div>`).join('')}
        ${Number(data.ticket.monnaie_rendue || 0) > 0 ? `
          <div class="row"><span>Reçu</span><strong>${formatPrice(data.ticket.total_recu)}</strong></div>
          <div class="row total"><span>Monnaie rendue</span><strong>${formatPrice(data.ticket.monnaie_rendue)}</strong></div>
        ` : ''}
        <div class="line"></div>
        <p class="center">Merci pour votre achat</p>
        <div class="cut"></div>
      </body>
    </html>
  `
  const frame = document.createElement('iframe')
  frame.setAttribute('title', `Ticket ${data.ticket.numero}`)
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.style.opacity = '0'
  frame.style.pointerEvents = 'none'
  document.body.appendChild(frame)

  const doc = frame.contentDocument || frame.contentWindow?.document
  if (!doc) {
    frame.remove()
    toast.error('Impression impossible')
    return false
  }

  doc.open()
  doc.write(html)
  doc.close()

  setTimeout(() => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    setTimeout(() => frame.remove(), 1000)
  }, 120)
  return true
}

function imprimerTicketTest() {
  imprimerTicket({
    ticket: {
      numero: 'TEST-80MM',
      date: new Date().toLocaleString('fr-FR'),
      caissier: auth.user?.name || 'Caissier',
      client_nom: 'Client test',
      client_telephone: '77 000 00 00',
      total_ttc: 15000,
      total_recu: 20000,
      monnaie_rendue: 5000,
      mention_tva: 'Vente caisse sans TVA',
      paiements: [{ mode_paiement: 'especes', montant: 15000, montant_recu: 20000 }],
    },
    facture: {
      lignes: [
        { designation: 'Produit test thermique', quantite: 1, total_ttc: 10000 },
        { designation: 'Service test', quantite: 1, total_ttc: 5000 },
      ],
    },
  })
}

async function ouvrirTiroirCaisse(showToast = true) {
  sauvegarderConfigMateriel()

  if (hardwareConfig.drawerMode === 'serial') {
    if (!navigator.serial?.requestPort) {
      if (showToast) toast.error('Web Serial non disponible sur ce navigateur. Utilisez le mode impression système.')
      return false
    }

    const port = await navigator.serial.requestPort()
    await port.open({ baudRate: 9600 })
    const writer = port.writable.getWriter()
    await writer.write(new Uint8Array([27, 112, 0, 50, 250]))
    writer.releaseLock()
    await port.close()
    if (showToast) toast.success('Commande tiroir envoyée au port série.')
    return true
  }

  imprimerOuvertureTiroir()
  if (showToast) toast.success('Commande envoyée à l’impression. Le tiroir s’ouvre si le pilote est configuré.')
  return true
}

function imprimerOuvertureTiroir() {
  const largeurTicket = Number(hardwareConfig.ticketWidth || 80)
  const frame = document.createElement('iframe')
  frame.setAttribute('title', 'Ouverture tiroir caisse')
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.style.opacity = '0'
  frame.style.pointerEvents = 'none'
  document.body.appendChild(frame)

  const doc = frame.contentDocument || frame.contentWindow?.document
  if (!doc) {
    frame.remove()
    return false
  }

  doc.open()
  doc.write(`
    <html>
      <head>
        <title>Ouverture tiroir</title>
        <style>
          @page { size: ${largeurTicket}mm auto; margin: 3mm; }
          body { width: ${Math.max(46, largeurTicket - 8)}mm; margin: 0 auto; font-family: monospace; font-size: 10px; text-align: center; }
        </style>
      </head>
      <body>OUVERTURE TIROIR<br>${new Date().toLocaleString('fr-FR')}</body>
    </html>
  `)
  doc.close()

  setTimeout(() => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    setTimeout(() => frame.remove(), 1000)
  }, 120)
  return true
}

function modePaiementLabel(mode) {
  const paiement = modesPaiementDisponibles.value.find(item => item.value === mode)
  return paiement?.label || mode
}

async function reimprimerTicket(mouvement) {
  if (!mouvement.facture?.id) {
    toast.error('Ticket introuvable pour ce mouvement')
    return
  }

  try {
    const { data } = await api.get(`/caisse/factures/${mouvement.facture?.id}/ticket`)
    afficherTicket(data)
  } catch (e) {
    toast.error(e.response?.data?.message || 'Réimpression impossible')
  }
}

async function loadMouvements() {
  if (!session.value) return
  const { data } = await api.get(`/caisse/sessions/${session.value.id}/mouvements`, { params: { per_page: 50 } })
  mouvements.value = data.data || []
}

async function loadFacturesComptoir(page = facturesComptoirMeta.current_page || 1) {
  facturesComptoirLoading.value = true
  try {
    const { data } = await api.get('/caisse/factures-comptoir', {
      params: {
        page,
        per_page: 20,
        search: facturesComptoirFilters.search || undefined,
        date_from: facturesComptoirFilters.date_from || undefined,
        date_to: facturesComptoirFilters.date_to || undefined,
      },
    })
    facturesComptoir.value = data.data || []
    Object.assign(facturesComptoirMeta, {
      current_page: data.current_page || 1,
      last_page: data.last_page || 1,
      total: data.total || 0,
      from: data.from || 0,
      to: data.to || 0,
    })
  } finally {
    facturesComptoirLoading.value = false
  }
}

function mouvementsFactureComptoir(facture) {
  return Array.isArray(facture?.caisse_mouvements) ? facture.caisse_mouvements : []
}

function caissierFactureComptoir(facture) {
  const mouvementVente = mouvementsFactureComptoir(facture).find(m => m.type === 'vente')
  return mouvementVente?.user?.name || facture?.commercial?.name || '-'
}

function modesFactureComptoir(facture) {
  const modes = mouvementsFactureComptoir(facture)
    .map(m => modePaiementLabel(m.mode_paiement))
    .filter(Boolean)

  return [...new Set(modes)].join(' + ') || '-'
}

function sessionFactureComptoir(facture) {
  const mouvementVente = mouvementsFactureComptoir(facture).find(m => m.type === 'vente')
  return mouvementVente?.session?.reference || '-'
}

function montantAvoirFacture(facture) {
  return (facture?.avoirs || [])
    .filter(avoir => avoir.statut !== 'annulee')
    .reduce((total, avoir) => total + Math.abs(Number(avoir.total_ttc || 0)), 0)
}

function quantiteAvoiriseePourLigne(facture, ligneId) {
  return (facture?.avoirs || [])
    .filter(avoir => avoir.statut !== 'annulee')
    .flatMap(avoir => avoir.lignes || [])
    .filter(ligne => Number(ligne.facture_ligne_origine_id || 0) === Number(ligneId))
    .reduce((total, ligne) => total + Math.abs(Number(ligne.quantite || 0)), 0)
}

function lignesRemboursementDepuisFacture(facture) {
  return (facture?.lignes || []).map((ligne) => {
    const vendue = Math.abs(Number(ligne.quantite || 0))
    const deja = quantiteAvoiriseePourLigne(facture, ligne.id)
    const max = Math.max(vendue - deja, 0)
    const net = vendue > 0 ? Math.abs(Number(ligne.total_ttc || 0)) / vendue : 0

    return {
      facture_ligne_id: ligne.id,
      designation: ligne.designation,
      quantite_vendue: vendue,
      quantite_max: Number(max.toFixed(3)),
      quantite: Number(max.toFixed(3)),
      prix_unitaire_net: net,
    }
  }).filter(ligne => ligne.quantite_max > 0)
}

function normaliserQuantiteRemboursement(ligne) {
  const quantite = Math.max(Number(ligne.quantite || 0), 0)
  ligne.quantite = Math.min(quantite, Number(ligne.quantite_max || 0))
}

function selectionnerToutesLesLignesRemboursement() {
  refundForm.lignes.forEach((ligne) => {
    ligne.quantite = Number(ligne.quantite_max || 0)
  })
}

function factureDejaRemboursee(facture) {
  const total = Math.abs(Number(facture?.total_ttc || 0))
  if (total <= 0) return true

  return montantAvoirFacture(facture) >= total - 0.01
}

async function ouvrirPdfFactureComptoir(facture) {
  try {
    await ouvrirPDF(`/caisse/factures/${facture.id}/pdf`, `${facture.numero}.pdf`)
  } catch (e) {
    toast.error('PDF impossible pour cette facture comptoir')
  }
}

function ouvrirRemboursementFacture(facture) {
  if (!session.value) {
    toast.error('Ouvrez une caisse avant d’enregistrer un remboursement.')
    return
  }
  if (factureDejaRemboursee(facture)) {
    toast.error('Cette facture est déjà totalement remboursée.')
    return
  }

  const mouvementVente = mouvementsFactureComptoir(facture).find(m => m.type === 'vente')
  refundFacture.value = facture
  Object.assign(refundForm, {
    motif: `Remboursement / retour client ${facture.numero}`,
    mode_paiement: mouvementVente?.mode_paiement || 'especes',
    reference_paiement: '',
    lignes: lignesRemboursementDepuisFacture(facture),
  })
  showRefundModal.value = true
}

async function rembourserFactureComptoir() {
  if (!refundFacture.value || refundForm.motif.trim().length < 3) return

  remboursementFactureLoading.value = refundFacture.value.id
  try {
    const { data } = await api.post(`/caisse/factures/${refundFacture.value.id}/rembourser`, {
      motif: refundForm.motif.trim(),
      mode_paiement: refundForm.mode_paiement,
      reference_paiement: refundForm.reference_paiement.trim() || undefined,
      lignes: refundForm.lignes
        .filter(ligne => Number(ligne.quantite || 0) > 0)
        .map(ligne => ({
          facture_ligne_id: ligne.facture_ligne_id,
          quantite: Number(ligne.quantite || 0),
        })),
    })
    toast.success(data.message || 'Remboursement enregistré')
    showRefundModal.value = false
    refundFacture.value = null
    Object.assign(refundForm, { motif: '', mode_paiement: 'especes', reference_paiement: '', lignes: [] })
    await Promise.all([
      loadFacturesComptoir(facturesComptoirMeta.current_page || 1),
      loadCaisse(),
    ])
  } catch (e) {
    toast.error(
      Object.values(e.response?.data?.errors || {})[0]?.[0]
      || e.response?.data?.message
      || 'Remboursement impossible'
    )
  } finally {
    remboursementFactureLoading.value = null
  }
}

function ouvrirAnnulationFacture(facture) {
  if (!session.value) {
    toast.error('Ouvrez une caisse avant d’annuler un ticket.')
    return
  }
  if (montantAvoirFacture(facture) > 0) {
    toast.error('Ce ticket possède déjà un avoir. Utilisez le remboursement.')
    return
  }
  cancelFacture.value = facture
  cancelForm.motif = `Annulation ticket ${facture.numero}`
  showCancelModal.value = true
}

async function annulerFactureComptoir() {
  if (!cancelFacture.value || cancelForm.motif.trim().length < 3) return

  cancelFactureLoading.value = true
  try {
    const mouvementVente = mouvementsFactureComptoir(cancelFacture.value).find(m => m.type === 'vente')
    const { data } = await api.post(`/caisse/factures/${cancelFacture.value.id}/annuler`, {
      motif: cancelForm.motif.trim(),
      mode_paiement: mouvementVente?.mode_paiement || undefined,
    })
    toast.success(data.message || 'Ticket annulé')
    showCancelModal.value = false
    cancelFacture.value = null
    cancelForm.motif = ''
    await Promise.all([
      loadFacturesComptoir(facturesComptoirMeta.current_page || 1),
      loadCaisse(),
    ])
  } catch (e) {
    toast.error(
      Object.values(e.response?.data?.errors || {})[0]?.[0]
      || e.response?.data?.message
      || 'Annulation impossible'
    )
  } finally {
    cancelFactureLoading.value = false
  }
}

async function ouvrirCloturePdf(caisseSession) {
  if (!caisseSession?.id) return

  try {
    const reference = caisseSession.reference || `cloture-caisse-${caisseSession.id}`
    await ouvrirPDF(`/caisse/sessions/${caisseSession.id}/cloture-pdf`, `${reference}.pdf`)
  } catch (e) {
    toast.error(e.response?.data?.message || 'PDF de clôture impossible')
  }
}

async function reimprimerFactureComptoir(facture) {
  if (!facture?.id) return
  try {
    const { data } = await api.get(`/caisse/factures/${facture.id}/ticket`)
    afficherTicket(data)
  } catch (e) {
    toast.error(e.response?.data?.message || 'Réimpression impossible')
  }
}

async function ouvrirCaisse() {
  saving.value = true
  try {
    await api.post('/caisse/ouvrir', openForm)
    toast.success('Caisse ouverte')
    openForm.solde_ouverture = 0
    openForm.notes_ouverture = ''
    activeCaisseTab.value = 'vente'
    await loadCaisse()
  } catch (e) {
    toast.error(e.response?.data?.message || e.response?.data?.errors?.caisse?.[0] || 'Ouverture impossible')
  } finally {
    saving.value = false
  }
}

async function ajouterMouvement() {
  saving.value = true
  try {
    await api.post('/caisse/mouvements', movementForm)
    toast.success('Mouvement ajoute')
    Object.assign(movementForm, { sens: 'entree', type: 'vente', libelle: '', montant: null, mode_paiement: 'especes', reference: '', description: '' })
    await loadCaisse()
  } catch (e) {
    toast.error(e.response?.data?.message || e.response?.data?.errors?.caisse?.[0] || 'Enregistrement impossible')
  } finally {
    saving.value = false
  }
}

async function fermerCaisse() {
  saving.value = true
  try {
    await api.post(`/caisse/sessions/${session.value.id}/fermer`, {
      ...closeForm,
      comptage: closeCashCounts
        .filter(ligne => Number(ligne.quantite || 0) > 0)
        .map(ligne => ({ valeur: Number(ligne.valeur || 0), quantite: Number(ligne.quantite || 0) })),
    })
    toast.success('Caisse fermee')
    session.value = null
    mouvements.value = []
    activeCaisseTab.value = 'vente'
    closeForm.solde_fermeture_reel = 0
    closeForm.notes_fermeture = ''
    closeCashCounts.forEach(ligne => { ligne.quantite = 0 })
    await loadCaisse()
  } catch (e) {
    toast.error(e.response?.data?.message || e.response?.data?.errors?.caisse?.[0] || 'Fermeture impossible')
  } finally {
    saving.value = false
  }
}

function appliquerComptageFermeture() {
  closeForm.solde_fermeture_reel = totalComptageFermeture.value
}

function formatPrice(n) {
  return new Intl.NumberFormat('fr-FR').format(Math.round(Number(n || 0)))
}

function formatQuantity(n) {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(Number(n || 0))
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('fr-FR') : '-'
}

function formatDate(value) {
  if (!value) return '-'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return `${match[3]}/${match[2]}/${match[1]}`
  return new Date(value).toLocaleDateString('fr-FR')
}

function formatTime(value) {
  return value ? new Date(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '-'
}

function typeLabel(type) {
  return {
    vente: 'Vente',
    encaissement: 'Encaissement',
    depense: 'Depense',
    retrait: 'Retrait',
    depot: 'Depot',
    correction: 'Correction',
    remboursement: 'Remboursement',
    autre: 'Autre',
  }[type] || type
}

function auditEventLabel(event) {
  return {
    remise_caisse: 'Remise',
    ticket_caisse_annule: 'Annulation',
    caisse_remboursement: 'Remboursement',
    mouvement_caisse: 'Mouvement',
    caisse_ouverte: 'Ouverture',
    caisse_fermee: 'Clôture',
    vente_boutique: 'Vente',
  }[event] || event
}

function auditEventClass(event) {
  return {
    remise_caisse: 'bg-amber-100 text-amber-800',
    ticket_caisse_annule: 'bg-red-100 text-red-700',
    caisse_remboursement: 'bg-orange-100 text-orange-700',
    mouvement_caisse: 'bg-slate-100 text-slate-700',
    caisse_ouverte: 'bg-emerald-100 text-emerald-700',
    caisse_fermee: 'bg-blue-100 text-blue-700',
    vente_boutique: 'bg-cyan-100 text-cyan-700',
  }[event] || 'bg-slate-100 text-slate-700'
}

function produitsMouvement(mouvement) {
  const lignes = mouvement.facture?.lignes || []
  if (!lignes.length) return ''
  return lignes
    .slice(0, 3)
    .map(l => `${l.designation} x ${Number(l.quantite)}`)
    .join(', ') + (lignes.length > 3 ? '...' : '')
}

onMounted(async () => {
  window.addEventListener('keydown', handleGlobalScannerKeydown)
  await chargerModesPaiementServeur()
  await loadCaisse()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalScannerKeydown)
  clearTimeout(scannerResetTimer)
})

usePageReactivation(() => Promise.all([loadProduits(), ...(showFacturesComptoirPanel.value ? [loadFacturesComptoir()] : []), ...(session.value ? [loadMouvements()] : [])]))
</script>

<style scoped>
.caisse-page {
  color: var(--saytu-shell-text, #0f172a);
}

.caisse-summary,
.caisse-session-bar,
.caisse-tabs-wrap {
  border: 1px solid color-mix(in srgb, var(--saytu-primary, #2563eb) 14%, var(--saytu-border, #e2e8f0));
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--saytu-primary, #2563eb) 6%, transparent), transparent 48%),
    var(--saytu-surface, #ffffff);
  box-shadow: 0 10px 30px color-mix(in srgb, var(--saytu-primary, #2563eb) 7%, transparent);
}

.caisse-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  border-radius: 1.25rem;
  padding: 0.75rem 1rem;
}

.caisse-summary-items {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
}

.caisse-summary-chip {
  display: inline-flex;
  min-width: 8.2rem;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--saytu-primary, #2563eb) 12%, var(--saytu-border, #e2e8f0));
  background: color-mix(in srgb, var(--saytu-surface, #ffffff) 88%, var(--saytu-primary, #2563eb) 12%);
  padding: 0.45rem 0.75rem;
}

.caisse-summary-chip span {
  color: var(--saytu-topbar-subtitle, #64748b);
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.caisse-summary-chip strong {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9rem;
  font-weight: 950;
}

.caisse-session-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  border-radius: 1.25rem;
  padding: 0.85rem 1rem;
}

.caisse-live-dot {
  height: 0.65rem;
  width: 0.65rem;
  border-radius: 999px;
  background: #10b981;
  box-shadow: 0 0 0 5px rgb(16 185 129 / 12%);
}

.caisse-tabs-wrap {
  border-radius: 1.2rem;
  padding: 0.35rem;
}

.caisse-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.caisse-tab {
  display: inline-flex;
  min-height: 2.45rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: 999px;
  padding: 0.55rem 0.9rem;
  font-size: 0.82rem;
  font-weight: 850;
  transition: all 0.15s ease;
}

.caisse-tab small {
  border-radius: 999px;
  background: rgb(255 255 255 / 78%);
  padding: 0.1rem 0.45rem;
  font-size: 0.68rem;
  font-weight: 950;
}

.caisse-tab-active {
  background: linear-gradient(135deg, var(--saytu-primary, #2563eb), var(--saytu-brand-to, #06b6d4));
  color: white;
  box-shadow: 0 10px 24px color-mix(in srgb, var(--saytu-primary, #2563eb) 22%, transparent);
}

.caisse-tab-idle {
  color: var(--saytu-topbar-subtitle, #64748b);
}

.caisse-tab-idle:hover {
  background: color-mix(in srgb, var(--saytu-primary, #2563eb) 8%, var(--saytu-surface, #ffffff));
  color: var(--saytu-shell-text, #0f172a);
}

@media (max-width: 768px) {
  .caisse-summary,
  .caisse-session-bar {
    align-items: stretch;
    flex-direction: column;
  }

  .caisse-summary-items,
  .caisse-tabs {
    justify-content: stretch;
  }

  .caisse-summary-chip,
  .caisse-tab {
    flex: 1 1 9rem;
  }
}

.touch-pos-surface {
  touch-action: manipulation;
}

.touch-step-btn {
  min-height: 48px;
  border-radius: 10px;
  border: 1px solid rgb(203 213 225);
  background: white;
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  color: rgb(15 23 42);
}

.touch-step-btn:active {
  transform: scale(0.97);
}

.touch-pay-btn {
  min-height: 54px;
  border-radius: 12px;
  border: 2px solid rgb(203 213 225);
  background: white;
  padding: 10px 12px;
  font-weight: 700;
  color: rgb(51 65 85);
}

.touch-pay-btn-active {
  border-color: rgb(8 145 178);
  background: rgb(236 254 255);
  color: rgb(14 116 144);
}

.ticket-preview-shell {
  border-radius: 1.5rem;
  border: 1px solid color-mix(in srgb, var(--saytu-primary, #2563eb) 18%, var(--saytu-border, #e2e8f0));
  background:
    radial-gradient(circle at top left, color-mix(in srgb, var(--saytu-primary, #2563eb) 16%, transparent), transparent 34%),
    color-mix(in srgb, var(--saytu-surface, #ffffff) 92%, var(--saytu-primary, #2563eb) 8%);
  padding: 1rem;
}

.ticket-paper {
  margin: 0 auto;
  max-width: 20rem;
  border-radius: 1.25rem;
  border: 1px solid color-mix(in srgb, var(--saytu-primary, #2563eb) 16%, var(--saytu-border, #e2e8f0));
  background: var(--saytu-surface, #ffffff);
  color: var(--saytu-shell-text, #0f172a);
  padding: 1rem;
  box-shadow: 0 18px 45px color-mix(in srgb, var(--saytu-primary, #2563eb) 12%, transparent);
}

.ticket-topline,
.ticket-line,
.ticket-total,
.ticket-payment {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.ticket-topline {
  color: var(--saytu-topbar-subtitle, #64748b);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.ticket-brand {
  margin-top: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.ticket-logo {
  display: inline-flex;
  height: 2.6rem;
  width: 2.6rem;
  align-items: center;
  justify-content: center;
  border-radius: 1rem;
  background: linear-gradient(135deg, var(--saytu-primary, #2563eb), var(--saytu-brand-to, #06b6d4));
  color: white;
  font-size: 0.85rem;
  font-weight: 900;
  box-shadow: 0 12px 22px color-mix(in srgb, var(--saytu-primary, #2563eb) 20%, transparent);
}

.ticket-brand h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 900;
}

.ticket-brand p,
.ticket-meta span,
.ticket-line span {
  color: var(--saytu-topbar-subtitle, #64748b);
  font-size: 0.76rem;
}

.ticket-meta {
  margin-top: 0.9rem;
  display: grid;
  gap: 0.45rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--saytu-primary, #2563eb) 6%, var(--saytu-surface, #ffffff));
  padding: 0.75rem;
  font-size: 0.8rem;
}

.ticket-meta div {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
}

.ticket-divider {
  margin: 0.85rem 0;
  border-top: 1px dashed color-mix(in srgb, var(--saytu-primary, #2563eb) 28%, var(--saytu-border, #e2e8f0));
}

.ticket-line {
  align-items: flex-start;
  font-size: 0.82rem;
}

.ticket-line div {
  display: grid;
  gap: 0.15rem;
}

.ticket-total {
  border-radius: 1rem;
  background: color-mix(in srgb, var(--saytu-primary, #2563eb) 11%, var(--saytu-surface, #ffffff));
  padding: 0.75rem;
  color: var(--saytu-primary, #2563eb);
  font-size: 0.95rem;
  font-weight: 900;
}

.ticket-payment {
  color: var(--saytu-topbar-subtitle, #64748b);
  font-size: 0.8rem;
}

.ticket-tax-note {
  margin-top: 0.25rem;
  text-align: right;
  color: var(--saytu-topbar-subtitle, #64748b);
  font-size: 0.68rem;
  font-weight: 900;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.ticket-payment strong,
.ticket-line > strong {
  color: var(--saytu-shell-text, #0f172a);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.ticket-thanks {
  margin-top: 1rem;
  text-align: center;
  color: var(--saytu-primary, #2563eb);
  font-size: 0.82rem;
  font-weight: 800;
}
</style>
