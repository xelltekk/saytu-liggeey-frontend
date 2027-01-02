<template>
  <div ref="containerRef" class="relative">
    <button ref="triggerRef" type="button" class="relative rounded-full p-2 text-white hover:bg-white/15"
            :aria-label="store.total ? `Notifications, ${store.total} non lues` : 'Notifications'"
            aria-controls="notifications-panel" :aria-expanded="showPanel" @click="togglePanel">
      <Bell aria-hidden="true" :size="22" />
      <span v-if="store.total" class="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
        {{ store.total > 99 ? '99+' : store.total }}
      </span>
    </button>

    <Teleport to="body">
      <div v-if="showPanel" ref="panelRef" id="notifications-panel" :style="panelStyle" role="dialog"
           aria-labelledby="notifications-title" class="notifications-floating-panel rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl">
        <header class="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 id="notifications-title" class="font-semibold">Notifications</h2>
            <p class="text-sm text-slate-600" aria-live="polite">{{ store.total }} non lue{{ store.total === 1 ? '' : 's' }}</p>
          </div>
          <div class="flex gap-1">
            <button type="button" class="rounded p-2 hover:bg-slate-100" aria-label="Actualiser" :aria-busy="store.loading"
                    :disabled="store.loading" @click="refresh"><RefreshCw :size="17" aria-hidden="true" /></button>
            <button ref="closeRef" type="button" class="rounded p-2 hover:bg-slate-100" aria-label="Fermer les notifications"
                    @click="closePanel(true)"><X :size="18" aria-hidden="true" /></button>
          </div>
        </header>

        <p v-if="readError || store.detailsError" role="alert" class="border-b border-red-100 bg-red-50 px-4 py-2 text-sm text-red-800">
          {{ readError || store.detailsError }}
        </p>

        <div class="notifications-scroll-area">
          <p v-if="store.loading && !visibleRows.length" role="status" class="p-5 text-sm text-slate-600">Chargement…</p>
          <p v-else-if="!visibleRows.length && !store.detailsError" class="p-5 text-sm text-slate-600">
            {{ store.total ? 'Retrouvez les autres alertes dans le centre de notifications.' : 'Vous êtes à jour.' }}
          </p>
          <section v-for="group in groups" :key="group.key" class="border-b border-slate-100 px-3 py-2 last:border-0">
            <h3 class="px-1 text-xs font-semibold text-slate-600">{{ group.label }}</h3>
            <ul class="divide-y divide-slate-100">
              <li v-for="row in group.rows" :key="row.key" class="flex items-center gap-1">
                <button type="button" class="portal-notification"
                        :disabled="pending(row.key)" @click="openNotification(row)">
                  <span class="portal-notification-title">{{ row.title }}</span>
                  <span v-if="row.message" class="portal-notification-message">{{ row.message }}</span>
                  <span v-if="row.date" class="portal-notification-date">{{ formatDate(row.date) }}</span>
                </button>
                <button v-if="row.key" type="button" class="shrink-0 rounded p-2 text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                        :aria-label="`Marquer comme lue · ${row.title}`" title="Marquer comme lue"
                        :disabled="pending(row.key)" @click="markVisible([row.key], $event)">
                  <Check :size="18" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>
        </div>

        <footer class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-200 px-4 py-3">
          <RouterLink to="/notifications" class="text-sm font-semibold text-blue-700 hover:underline" @click="closePanel()">Centre complet</RouterLink>
          <button v-if="visibleKeys.length" type="button" class="text-sm font-semibold text-blue-700 hover:underline disabled:opacity-50"
                  :disabled="visibleKeys.some(pending)" @click="markVisible(visibleKeys, $event)">Marquer l’aperçu comme lu</button>
        </footer>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { Bell, Check, RefreshCw, X } from 'lucide-vue-next'
import { useNotificationsStore } from '@/stores/notifications'
import { useAuthStore } from '@/stores/auth'
import { useModulesStore } from '@/stores/modules'
import { moduleSessionIdentity } from '@/module-system/modulePolicy.mjs'
import { contributionContextSignature } from '@/module-system/moduleContributions.mjs'

const router = useRouter()
const store = useNotificationsStore()
const auth = useAuthStore(), modules = useModulesStore()
const showPanel = ref(false)
const containerRef = ref(null), triggerRef = ref(null), panelRef = ref(null), closeRef = ref(null)
const panelStyle = ref({})
const readError = ref('')
let timer

const labels = {
  demandes_validation: 'Demandes à valider', rh_alertes: 'Ressources humaines',
  achats: 'Achats', portail_clients: 'Portail clients', factures_retard: 'Factures en retard',
  devis_attente: 'Devis en attente', stock_alerte: 'Stock en alerte', alertes_intelligentes: 'Alertes intelligentes',
}
const groups = computed(() => Object.entries(labels).map(([key, label]) => ({
  key, label, rows: (store.details[key] || []).map(item => displayItem(key, item)),
})).filter(group => group.rows.length))
const visibleRows = computed(() => groups.value.flatMap(group => group.rows))
const visibleKeys = computed(() => [...new Set(visibleRows.value.map(row => row.key).filter(Boolean))])
const pending = key => store.pendingReads.includes(key)
const money = value => value == null ? '' : new Intl.NumberFormat('fr-FR').format(value)

// Présente les différents types avec les mêmes actions et conserve leurs destinations.
function displayItem(group, item) {
  const generic = {
    key: item.key, title: item.title || item.label || labels[group],
    message: item.message || [item.reference, item.user_name, money(item.amount)].filter(Boolean).join(' · '),
    date: item.date, path: item.route || ({ rh_alertes: '/rh', achats: '/achats', demandes_validation: '/depenses' }[group] || '/notifications'),
    query: item.query || {},
  }
  if (group === 'factures_retard') return { ...generic, title: item.numero || 'Facture en retard', date: item.date_echeance,
    message: [item.client?.nom, money(item.reste_a_payer)].filter(Boolean).join(' · '), path: '/factures', query: { open: item.id } }
  if (group === 'devis_attente') return { ...generic, title: item.numero || 'Devis en attente', date: item.date_validite,
    message: [item.client?.nom, money(item.total_ttc)].filter(Boolean).join(' · '), path: '/devis', query: { open: item.id } }
  if (group === 'stock_alerte') return { ...generic, title: item.libelle || 'Stock en alerte', path: '/stock',
    message: `${item.reference || ''} · Quantité ${item.quantite_actuelle} / seuil ${item.stock_alerte}` }
  return generic
}

// Affiche une date de document sans décalage lié au fuseau du navigateur.
function formatDate(value) {
  const date = new Date(String(value).replace(' ', 'T').replace(/^(\d{4}-\d{2}-\d{2})$/, '$1T00:00:00'))
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR')
}

// Ancre le panneau à la cloche et le maintient dans la fenêtre.
function positionPanel() {
  if (!showPanel.value || !containerRef.value) return
  const rect = containerRef.value.getBoundingClientRect()
  const width = Math.max(0, Math.min(460, window.innerWidth - 24))
  const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 180))
  const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
  panelStyle.value = { left: `${left}px`, top: `${top}px`, width: `${width}px`, maxHeight: `${Math.max(100, Math.min(570, window.innerHeight - top - 12))}px` }
}

async function togglePanel() {
  if (showPanel.value) return closePanel()
  showPanel.value = true
  readError.value = ''
  positionPanel()
  void refresh()
  await nextTick()
  closeRef.value?.focus()
}

function closePanel(restoreFocus = false) {
  showPanel.value = false
  if (restoreFocus) triggerRef.value?.focus()
}

async function refresh() {
  readError.value = ''
  await Promise.all([store.fetchBadges({ force: true }), store.fetchDetails({ force: true })])
}

// Affiche un échec de lecture et laisse l’alerte à sa place pour réessayer.
async function markVisible(keys, event) {
  readError.value = ''
  const active = event?.currentTarget
  const success = await store.markReadMany(keys)
  if (!success) {
    readError.value = 'Lecture non enregistrée. Réessayez.'
    return false
  }
  if (active && showPanel.value) {
    await nextTick()
    if (!active.isConnected && document.activeElement === document.body) closeRef.value?.focus()
  }
  return true
}

async function openNotification(row) {
  if (row.key && !row.key.startsWith('rh_bulletin:') && !await markVisible([row.key])) return
  closePanel()
  await router.push({ path: row.path, query: row.query })
}

function outside(event) {
  if (!containerRef.value?.contains(event.target) && !panelRef.value?.contains(event.target)) closePanel()
}
function escape(event) {
  if (event.key === 'Escape' && showPanel.value) closePanel(true)
}
function refreshVisible() {
  if (document.visibilityState !== 'visible') return
  if (showPanel.value) void refresh()
  else void store.fetchBadges()
}

watch(() => moduleSessionIdentity(auth.user), () => {
  closePanel()
  readError.value = ''
  void store.fetchBadges({ force: true })
})
watch(() => contributionContextSignature(modules.context, auth.user), () => {
  if (showPanel.value) void refresh()
  else void store.fetchBadges({ force: true })
})

onMounted(() => {
  refreshVisible()
  timer = setInterval(refreshVisible, 60000)
  window.addEventListener('resize', positionPanel)
  window.addEventListener('scroll', positionPanel, true)
  document.addEventListener('click', outside)
  document.addEventListener('keydown', escape)
  document.addEventListener('visibilitychange', refreshVisible)
})
onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('resize', positionPanel)
  window.removeEventListener('scroll', positionPanel, true)
  document.removeEventListener('click', outside)
  document.removeEventListener('keydown', escape)
  document.removeEventListener('visibilitychange', refreshVisible)
})
</script>

<style scoped>
.notifications-floating-panel {
  position: fixed;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.notifications-floating-panel > header,
.notifications-floating-panel > footer {
  flex-shrink: 0;
}
.notifications-scroll-area {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.portal-notification { flex: 1; min-width: 0; text-align: left; padding: 10px 6px; border-radius: 6px; overflow-wrap: anywhere; }
.portal-notification:hover { background: #f0f9ff; }
.portal-notification:focus-visible { outline: 2px solid #1d4ed8; }
.portal-notification-title { color: #0f172a; display: block; font-size: 14px; font-weight: 600; }
.portal-notification-message { color: #334155; display: block; font-size: 13px; }
.portal-notification-date { color: #475569; display: block; font-size: 12px; }
</style>
