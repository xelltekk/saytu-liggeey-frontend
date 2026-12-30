<template>
  <div
    class="app-shell min-h-screen bg-[#f4f7fb] text-slate-700 transition-colors lg:flex"
    :class="viewportClass"
    :data-device="deviceType"
  >
    <div
      v-if="mobileSidebarOpen"
      class="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden"
      @click="mobileSidebarOpen = false"
    ></div>

    <!-- ================= SIDEBAR ================= -->
    <aside
      id="main-sidebar"
      aria-label="Navigation principale"
      :class="[
        'app-sidebar fixed inset-y-0 left-0 z-40 flex h-screen w-72 flex-col bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white shadow-2xl transition-all duration-300 lg:translate-x-0',
        mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full',
        sidebarOpen ? 'lg:w-72' : 'lg:w-24'
      ]"
    >
      <!-- Logo -->
      <div class="h-20 flex items-center px-5 border-b border-slate-700">
        <div
          class="app-brand-chip flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 shadow-lg ring-1 ring-white/10"
        >
          <img
            v-if="companyLogoUrl"
            :src="companyLogoUrl"
            :alt="company.nom || 'Logo société'"
            class="h-full w-full bg-white/95 object-contain p-1.5"
            @error="handleCompanyLogoError"
          />
          <span v-else class="text-xl font-black">SL</span>
        </div>

        <transition name="fade">
          <div v-if="sidebarOpen" class="ml-4">
            <h1 class="font-bold text-lg tracking-wide">Saytu Liggéey 2.0</h1>
            <p class="text-xs text-slate-400">Business Suite</p>
          </div>
        </transition>
      </div>

      <!-- Menu -->
      <nav aria-label="Rubriques de l'application" class="flex-1 px-4 py-5 overflow-y-auto space-y-2">
        <router-link
          v-if="!sidebarOpen"
          v-for="item in menuItems"
          :key="item.to"
          :to="item.to"
          @click="mobileSidebarOpen = false"
          class="app-sidebar-link group relative flex items-center rounded-2xl px-4 py-3 transition-all duration-300 hover:bg-white/10 hover:translate-x-1"
          :class="isActive(item.to)
            ? 'app-sidebar-link-active bg-white/10 backdrop-blur-lg border border-white/10 shadow-lg'
            : 'app-sidebar-link-idle'"
        >
          <!-- Active bar -->
          <div
            v-if="isActive(item.to)"
            class="app-sidebar-active-bar absolute left-0 top-2 bottom-2 w-1 rounded-full"
          ></div>

          <!-- Icon -->
          <component
            :is="item.icon"
            class="w-5 h-5 shrink-0"
          />

          <!-- Label -->
          <transition name="fade">
            <span
              v-if="sidebarOpen"
              class="ml-4 font-medium text-sm flex-1"
            >
              {{ item.label }}
            </span>
          </transition>

        </router-link>

        <router-link
          v-if="sidebarOpen && dashboardMenuItem"
          :to="dashboardMenuItem.to"
          @click="mobileSidebarOpen = false"
          class="app-sidebar-link group relative flex items-center rounded-2xl px-4 py-3 transition-all duration-300 hover:bg-white/10 hover:translate-x-1"
          :class="isActive(dashboardMenuItem.to)
            ? 'app-sidebar-link-active bg-white/10 backdrop-blur-lg border border-white/10 shadow-lg'
            : 'app-sidebar-link-idle'"
        >
          <div
            v-if="isActive(dashboardMenuItem.to)"
            class="app-sidebar-active-bar absolute left-0 top-2 bottom-2 w-1 rounded-full"
          ></div>
          <component :is="dashboardMenuItem.icon" class="h-5 w-5 shrink-0" />
          <span class="ml-4 flex-1 text-sm font-semibold notranslate" translate="no">{{ dashboardMenuItem.label }}</span>
        </router-link>

        <div v-if="sidebarOpen" v-for="group in groupedMenuItems" :key="group.key" class="space-y-1">
          <button
            type="button"
            @click="toggleMenuGroup(group.key)"
            class="app-sidebar-group-button flex w-full items-center rounded-2xl px-4 py-3 text-left transition-all duration-300 hover:bg-white/10"
            :class="isGroupActive(group) ? 'app-sidebar-group-active bg-white/10 border border-white/10' : ''"
          >
            <component :is="group.icon" class="h-5 w-5 shrink-0" />
            <span class="ml-4 flex-1 text-sm font-semibold notranslate" translate="no">{{ group.label }}</span>
            <ChevronDown
              class="h-4 w-4 transition-transform"
              :class="openMenuGroups[group.key] ? 'rotate-180' : ''"
            />
          </button>

          <div v-show="openMenuGroups[group.key]" class="ml-3 space-y-1 border-l border-white/10 pl-3">
            <router-link
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              @click="mobileSidebarOpen = false"
              class="app-sidebar-link app-sidebar-sub-link group relative flex items-center rounded-xl px-3 py-2.5 transition-all duration-300 hover:bg-white/10"
              :class="isActive(item.to) ? 'app-sidebar-link-active bg-white/10' : 'app-sidebar-link-idle text-slate-200'"
            >
              <div
                v-if="isActive(item.to)"
                class="app-sidebar-active-bar absolute left-0 top-2 bottom-2 w-1 rounded-full"
              ></div>
              <component :is="item.icon" class="h-4 w-4 shrink-0" />
              <span class="ml-3 flex-1 text-sm font-medium notranslate" translate="no">{{ item.label }}</span>
            </router-link>
          </div>
        </div>
      </nav>

      <!-- Bottom -->
      <div class="p-4 border-t border-slate-700">
        <div class="flex items-center">
          <div
            class="app-user-chip flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 font-bold shadow-lg ring-2 ring-white/10"
          >
            <img
              v-if="userPhotoUrl"
              :src="userPhotoUrl"
              :alt="auth.user?.name || 'Utilisateur'"
              class="h-full w-full object-cover"
              @error="hideUserPhoto = true"
            />
            <span v-else>{{ userInitials }}</span>
          </div>

          <transition name="fade">
            <div v-if="sidebarOpen" class="ml-3 overflow-hidden">
              <p class="font-semibold truncate text-sm">
                {{ auth.user?.name || 'Utilisateur' }}
              </p>

              <p class="text-xs text-slate-400 capitalize">
                {{ roleLabel(auth.user?.role) }}
              </p>
            </div>
          </transition>
        </div>

      </div>
    </aside>

    <!-- ================= CONTENT ================= -->
    <div
      :class="[
        'flex min-h-screen min-w-0 flex-1 flex-col overflow-hidden transition-all duration-300',
        sidebarOpen ? 'lg:ml-72' : 'lg:ml-24'
      ]"
    >

      <!-- ================= HEADER ================= -->
      <header
        class="app-topbar min-h-20 bg-white/80 backdrop-blur-xl border-b border-slate-200 px-4 py-3 sm:px-6 flex flex-col gap-3 shadow-sm transition-colors md:flex-row md:items-center md:justify-between"
      >
        <!-- Left -->
        <div class="flex min-w-0 items-center gap-3 sm:gap-4">
          <!-- Toggle -->
          <button
            type="button"
            @click="toggleSidebar"
            class="w-11 h-11 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-100 transition"
            title="Menu"
            aria-label="Ouvrir ou réduire le menu principal"
            aria-controls="main-sidebar"
            :aria-expanded="isDesktop ? sidebarOpen : mobileSidebarOpen"
          >
            <PanelLeftClose v-if="sidebarOpen && !mobileSidebarOpen" class="w-5 h-5" />
            <PanelLeftOpen v-else class="w-5 h-5" />
          </button>

          <!-- Page title -->
          <div class="min-w-0">
            <h2 class="app-page-title truncate text-lg font-bold text-slate-800 sm:text-xl">
              {{ pageTitle }}
            </h2>

            <p class="app-page-subtitle hidden text-xs text-slate-500 sm:block">
              Bienvenue sur Saytu Liggéey 2.0
            </p>
          </div>
        </div>

        <!-- Right -->
        <div class="flex w-full min-w-0 items-center justify-end gap-2 sm:gap-3 md:w-auto">

          <!-- Search (Ctrl+K) -->
          <button
            type="button"
            @click="showCommandPalette = true"
            class="relative hidden xl:flex items-center w-64 2xl:w-80 rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-400 hover:border-cyan-400 hover:text-slate-600 transition focus:outline-none focus:ring-2 focus:ring-cyan-400"
            title="Recherche globale"
            aria-label="Ouvrir la recherche globale"
          >
            <Search class="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <span class="flex-1 text-left">Rechercher...</span>
            <kbd class="px-1.5 py-0.5 text-[10px] bg-slate-100 rounded border border-slate-300 font-mono text-slate-500">
              {{ isMac ? '⌘K' : 'Ctrl+K' }}
            </kbd>
          </button>

          <!-- Bouton recherche compact (mobile/tablette) -->
          <button
            type="button"
            @click="showCommandPalette = true"
            class="w-11 h-11 xl:hidden rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-100 transition"
            title="Recherche (Ctrl+K)"
            aria-label="Ouvrir la recherche globale"
          >
            <Search class="w-5 h-5" />
          </button>

          <!-- Notifications -->
          <div v-if="auth.user?.role !== 'caissier'" class="relative">
            <NotificationsBell />
          </div>

          <!-- Date -->
          <div class="hidden lg:block text-sm text-slate-500">
            {{ today }}
          </div>

          <button
            v-if="auth.user?.role === 'caissier' && !isFullscreen"
            @click="entrerPleinEcran"
            class="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-100 bg-cyan-50 px-3 text-sm font-medium text-cyan-700 transition hover:bg-cyan-100"
            title="Plein ecran"
          >
            <Maximize class="h-4 w-4 shrink-0" />
            <span class="hidden xl:inline">Plein ecran</span>
          </button>

          <!-- Logout -->
          <button
            @click="handleLogout"
            class="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-100 bg-cyan-50 px-3 text-sm font-medium text-cyan-700 transition hover:bg-cyan-100 hover:text-cyan-800"
            title="Déconnexion"
            aria-label="Se déconnecter"
          >
            <LogOut class="h-4 w-4 shrink-0" />
            <span class="hidden xl:inline">Déconnexion</span>
          </button>
        </div>
      </header>

      <!-- ================= MAIN ================= -->
      <main class="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
        <!-- Dynamic Page -->
        <div
          class="app-surface min-w-0 bg-white rounded-2xl lg:rounded-3xl border border-slate-100 shadow-sm p-3 transition-colors sm:p-4 lg:p-6"
        >
          <SaytuAssistant
            v-if="assistantAccess.length"
            :key="assistantIdentity"
            :home="route.path === '/'"
            :access="assistantAccess"
            :name="auth.user?.name"
          />
          <router-view v-slot="{ Component, route: viewRoute }">
            <ModuleRouteCache :component="Component" :route="viewRoute" />
          </router-view>
        </div>
      </main>
    </div>

    <ToastContainer />

    <!-- Command Palette (Ctrl+K) -->
    <CommandPalette v-model="showCommandPalette" />

    <div
      v-if="minimizedWindows.length"
      class="fixed bottom-4 right-4 z-[100] w-[min(24rem,calc(100vw-2rem))] rounded-3xl border border-[var(--theme-border,#bfdbfe)] bg-white/95 p-3 shadow-2xl backdrop-blur-xl"
    >
      <div class="mb-2 flex items-center justify-between gap-2 px-1">
        <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--theme-primary,#2563eb)]">
          <Minus class="h-4 w-4" />
          Fenêtres réduites
        </div>
        <span class="rounded-full bg-[var(--theme-soft,#eef6ff)] px-2 py-0.5 text-[11px] font-bold text-[var(--theme-primary,#2563eb)]">
          {{ minimizedWindows.length }}
        </span>
      </div>

      <div class="space-y-2">
        <div
          v-for="windowItem in minimizedWindows"
          :key="windowItem.id"
          class="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm shadow-sm transition hover:border-[var(--theme-primary,#2563eb)] hover:bg-white"
        >
          <button
            type="button"
            class="min-w-0 flex-1 text-left"
            @click="restoreMinimizedWindow(windowItem)"
          >
            <span class="block truncate font-semibold text-slate-800">{{ windowItem.title }}</span>
            <span class="block truncate text-xs text-slate-500">Cliquez pour reprendre la saisie</span>
          </button>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--theme-primary,#2563eb)] transition hover:bg-[var(--theme-soft,#eef6ff)]"
            title="Reprendre"
            aria-label="Reprendre la fenêtre"
            @click="restoreMinimizedWindow(windowItem)"
          >
            <RotateCcw class="h-4 w-4" />
          </button>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-cyan-50 hover:text-cyan-700"
            title="Fermer"
            aria-label="Fermer la fenêtre réduite"
            @click="closeMinimizedWindow(windowItem)"
          >
            <X class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { provideAssistantTransfer } from '@/components/assistantTransfer'
import SaytuAssistant from '@/components/SaytuAssistant.vue'
import { computed, reactive, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/composables/useTheme'
import { setCurrency, syncAmountTableNotes } from '@/composables/useCurrency'
import { useViewport } from '@/composables/useViewport'
import { useWindowDock } from '@/composables/useWindowDock'
import api from '@/services/api'
import { isXelltekkAdmin as userIsXelltekkAdmin } from '@/utils/platformAccess'
import { activeBusinessModules, businessPermission, businessSections } from '@/utils/businessModules'
import { canUseSubscriberPortal, subscriberSections } from '@/utils/subscriberPortal'

import ModuleRouteCache from '@/module-system/ModuleRouteCache.vue'
import { projectModuleMenus } from '@/module-system/menuRegistry.mjs'
import { useModulesStore } from '@/stores/modules'
import { mayManageModules, moduleSessionIdentity, moduleAvailabilitySignature } from '@/module-system/modulePolicy.mjs'
import ToastContainer from '@/components/ToastContainer.vue'
import NotificationsBell from '@/components/NotificationsBell.vue'
import CommandPalette from '@/components/CommandPalette.vue'

import {
  LayoutDashboard,
  Users,
  Target,
  Package,
  FolderTree,
  Warehouse,
  Boxes,
  FileText,
  Receipt,
  CreditCard,
  Wallet,
  Truck,
  ShoppingCart,
  Printer,
  BookOpen,
  ScrollText,
  BookMarked,
  Scale,
  Settings,
  UserCog,
  ShieldCheck,
  KeyRound,
  Sparkles,
  Rocket,
  CalendarDays,
  Search,
  PanelLeftOpen,
  PanelLeftClose,
  ChevronDown,
  Minus,
  Maximize,
  LogOut,
  RotateCcw,
  X
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()

const auth = useAuthStore()
const modules = useModulesStore()
const dock = useWindowDock()

const sidebarOpen = ref(true)
const mobileSidebarOpen = ref(false)
const showCommandPalette = ref(false)
const isFullscreen = ref(false)
const { applyTheme } = useTheme()
const { isDesktop, isMobile, deviceType, viewportClass } = useViewport()
const logoVersion = ref(Date.now())
const hideUserPhoto = ref(false)
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000
const INACTIVITY_CHECK_MS = 30 * 1000
const inactivityEvents = ['click', 'keydown', 'mousemove', 'mousedown', 'scroll', 'touchstart', 'pointerdown']
const lastActivityAt = ref(Date.now())
let inactivityCheckTimer = null
let inactivityLogoutRunning = false
let amountTableObserver = null
const company = reactive({
  nom: 'Saytu Liggéey 2.0',
  logo: '',
  devise_defaut: 'XOF',
})
const openMenuGroups = ref({
  pilotage: false,
  ventes: false,
  boutique: false,
  achats: false,
  stock: false,
  analyse: false,
  comptabilite: false,
  rh: false,
  administration: false,
  configuration: false,
})

const isMac = computed(() => {
  if (typeof navigator === 'undefined') return false
  return /Mac|iPhone|iPad/.test(navigator.platform)
})

const minimizedWindows = computed(() => dock.windows.value)

const tousLesMenus = [
  { to: '/configuration/modules', label: 'Modules', icon: Settings, roles: ['admin'], moduleAdministration: true },
  ...activeBusinessModules.map(([key, label]) => ({ to: `/metier/${key}`, label, icon: FileText, roles: [], permission: `${key}.view`, businessKey: key })),
  ...subscriberSections.map(([key, label]) => ({ to: `/espace-client/${key}`, label, icon: BookOpen, roles: ['admin', 'gerant'], subscriberOnly: true })),
  {
    to: '/',
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    permission: 'dashboard.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable']
  },

  {
    to: '/pilotage',
    label: 'Pilotage',
    icon: Sparkles,
    permission: 'pilotage.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable', 'caissier']
  },

  {
    to: '/agenda',
    label: 'Agenda',
    icon: CalendarDays,
    permission: 'agenda.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable', 'caissier']
  },

  {
    to: '/clients',
    label: 'Clients',
    icon: Users,
    permission: 'clients.view',
    roles: ['admin', 'gerant', 'commercial', 'comptable']
  },

  {
    to: '/prospection',
    label: 'Prospection',
    icon: Target,
    permission: 'prospection.view',
    roles: ['admin', 'gerant', 'commercial']
  },

  {
    to: '/devis',
    label: 'Devis',
    icon: FileText,
    permission: 'devis.view',
    roles: ['admin', 'gerant', 'commercial', 'comptable']
  },

  {
    to: '/factures',
    label: 'Factures',
    icon: Receipt,
    permission: 'factures.view',
    roles: ['admin', 'gerant', 'commercial', 'comptable']
  },

  {
    to: '/caisse',
    label: 'Caisse',
    icon: Wallet,
    permission: 'caisse.view',
    roles: ['admin', 'gerant', 'comptable', 'caissier']
  },

  {
    to: '/achats',
    label: 'Achats fournisseurs',
    icon: ShoppingCart,
    permission: 'achats.view',
    roles: ['admin', 'gerant', 'magasinier', 'comptable']
  },

  {
    to: '/produits',
    label: 'Produits',
    icon: Package,
    permission: 'produits.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable']
  },

  {
    to: '/categories-produits',
    label: 'Catégories',
    icon: FolderTree,
    permission: 'produits.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable']
  },

  {
    to: '/entrepots',
    label: 'Entrepôts',
    icon: Warehouse,
    permission: 'stock.view',
    roles: ['admin', 'gerant', 'magasinier', 'comptable']
  },

  {
    to: '/stock',
    label: 'Stock',
    icon: Boxes,
    permission: 'stock.view',
    roles: ['admin', 'gerant', 'magasinier', 'comptable']
  },

  {
    to: '/tresorerie-comptes',
    label: 'Trésorerie',
    icon: Wallet,
    permission: 'tresorerie.view',
    roles: ['admin', 'gerant', 'comptable']
  },

  {
    to: '/compta/plan',
    label: 'Plan comptable',
    icon: BookOpen,
    permission: 'comptabilite.view',
    roles: ['admin', 'gerant', 'comptable']
  },

  {
    to: '/compta/grand-livre',
    label: 'Grand livre',
    icon: BookMarked,
    permission: 'comptabilite.view',
    roles: ['admin', 'gerant', 'comptable']
  },

  {
    to: '/compta/balance',
    label: 'Balance',
    icon: Scale,
    permission: 'comptabilite.view',
    roles: ['admin', 'gerant', 'comptable']
  },

  {
    to: '/paiements',
    label: 'Paiements clients',
    icon: CreditCard,
    permission: 'paiements.view',
    roles: ['admin', 'gerant', 'comptable', 'caissier']
  },

  {
    to: '/recouvrement',
    label: 'Recouvrement clients',
    icon: Receipt,
    permission: 'recouvrement.view',
    roles: ['admin', 'gerant', 'commercial', 'comptable']
  },

  {
    to: '/fournisseurs-reglements',
    label: 'Règlements fournisseurs',
    icon: Truck,
    permission: 'fournisseurs_reglements.view',
    roles: ['admin', 'gerant', 'comptable']
  },

  {
    to: '/compta/ecritures',
    label: 'Écritures',
    icon: ScrollText,
    permission: 'comptabilite.view',
    roles: ['admin', 'gerant', 'comptable']
  },

  {
    to: '/depenses',
    label: 'Dépenses',
    icon: Wallet,
    permission: 'depenses.view',
    roles: ['admin', 'gerant', 'comptable', 'caissier', 'commercial', 'magasinier']
  },

  {
    to: '/rh',
    label: 'Ressources humaines',
    icon: Users,
    permission: 'rh.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable']
  },

  {
    to: '/leasing',
    label: 'Leasing imprimantes',
    icon: Printer,
    permission: 'leasing.view',
    roles: ['admin', 'gerant', 'commercial', 'magasinier', 'comptable']
  },

  {
    to: '/utilisateurs',
    label: 'Accès & Utilisateurs',
    icon: UserCog,
    permission: 'utilisateurs.view',
    roles: ['admin']
  },

  {
    to: '/roles-permissions',
    label: 'Rôles & permissions',
    icon: ShieldCheck,
    permission: 'access_control.view',
    roles: ['admin']
  },

  {
    to: '/securite',
    label: 'Sécurité & sauvegarde',
    icon: ShieldCheck,
    permission: 'access_control.view',
    roles: ['admin']
  },

  {
    to: '/licence',
    label: 'Licence & abonnement',
    icon: KeyRound,
    permission: 'licence.view',
    roles: ['admin'],
    tenantOnly: true
  },

  {
    to: '/xelltekk-admin',
    label: 'XELLTEKK Admin',
    icon: ShieldCheck,
    permission: 'xelltekk_admin.view',
    roles: ['admin'],
    xelltekkOnly: true
  },

  {
    to: '/parametres',
    label: 'Ma société',
    icon: Settings,
    permission: 'parametres.view',
    roles: ['admin', 'gerant']
  },

  {
    to: '/demarrage',
    label: 'Démarrage client',
    icon: Rocket,
    permission: 'dashboard.view',
    roles: ['admin'],
    tenantOnly: true
  },
  {
    to: '/importation',
    label: 'Importation des données',
    icon: Settings,
    roles: ['admin']
  }
]

const menuItems = computed(() => {
  const role = roleForAccess(auth.user)
  if (!role) return []

  // Chaque domaine migré fournit ses menus ; les domaines historiques gardent leurs règles actuelles.
  return projectModuleMenus(tousLesMenus, modules.context).filter(canAccessMenuItem)
})

const assistantAccess = computed(() => {
  const role = roleForAccess(auth.user)
  const paths = new Set(menuItems.value.map(item => item.to))
  const allowed = []
  if (paths.has('/prospection') && ['admin','gerant','commercial'].includes(role)) allowed.push('prospection')
  if (paths.has('/stock') && ['admin','gerant','magasinier','comptable'].includes(role)) allowed.push('stock')
  if (['admin','gerant','commercial','comptable'].includes(role)) {
    if (paths.has('/devis')) allowed.push('devis')
    if (paths.has('/factures')) allowed.push('factures')
  }
  if (['admin','gerant','comptable'].includes(role) && paths.has('/') && paths.has('/tresorerie-comptes') && paths.has('/compta/plan')) allowed.push('cashForecast')
  if (paths.has('/caisse') && ['admin','gerant','caissier','comptable'].includes(role) && (role==='admin'||userHasPermission('caisse.create'))) allowed.push('sellPOS')
  if (paths.has('/depenses') && (role==='admin'||userHasPermission('depenses.create'))) allowed.push('depenses','createExpense')
  if (!allowed.length) return []
  for (const key of ['agenda','paiements','produits','factures']) {
    if (!paths.has('/'+key)) continue
    if (key==='agenda' || key==='paiements') allowed.push(key)
    if (role==='admin' || userHasPermission(key+'.create')) allowed.push('new-'+key)
  }
  if (paths.has('/')) allowed.push('dashboard')
  if (paths.has('/clients')) allowed.push('clients')
  if (paths.has('/produits')) allowed.push('produits')
  if (['admin','gerant'].includes(role) && paths.has('/pilotage') && paths.has('/produits')) allowed.push('marginWatch')
  for (const page of ['achats','fournisseurs-reglements','caisse','rh','tresorerie-comptes','compta/grand-livre']) {
    if (paths.has('/'+page)) allowed.push(page)
  }
  if (allowed.includes('factures') && allowed.includes('paiements') && allowed.includes('new-paiements') && ['admin','gerant','comptable'].includes(role)) allowed.push('collectInvoice')
  if (paths.has('/metier/commandes_clients') && businessPermission(auth.user,'commandes_clients','create')) allowed.push('createOrder')
  if (role === 'commercial') allowed.push('salesOnly')
  if (allowed.includes('clients') && (role === 'admin' || userHasPermission('clients.create'))) allowed.push('createClient')
  if (allowed.includes('devis') && allowed.includes('clients') && (role === 'admin' || userHasPermission('devis.create'))) allowed.push('createQuote')
  if (allowed.includes('prospection') && (role === 'admin' || userHasPermission('prospection.create'))) allowed.push('createTask')
  return allowed
})

const assistantIdentity = computed(() => [moduleSessionIdentity(auth.user), roleForAccess(auth.user), modules.revision, assistantAccess.value.join(',')].join(':'))
provideAssistantTransfer(assistantIdentity,assistantAccess)

function canAccessMenuItem(item) {
  const role = roleForAccess(auth.user)
  const directRole = auth.user?.role
  if (!role) return false
  if (item.moduleAdministration) return mayManageModules(auth.user)
  if (!modules.allowsPath(item.to)) return false
  if (item.subscriberOnly) return canUseSubscriberPortal(auth.user)
  if (item.xelltekkOnly && !isXelltekkAdmin()) return false
  if (item.tenantOnly && (!auth.user?.tenant || auth.user.tenant.is_platform)) return false
  if (!licenceAllowsMenuItem(item)) return false
  if (item.manifestManaged) return role === 'admin' || directRole === 'admin' || userHasPermission(item.permission)
  if (item.businessKey) return businessPermission(auth.user, item.businessKey)
  if (role === 'admin' || directRole === 'admin') return true
  if (item.roles.includes(role) || item.roles.includes(directRole)) return true
  if (item.permission && userHasPermission(item.permission)) return true

  return false
}

function roleForAccess(user) {
  return user?.base_role || user?.role
}

function licenceAllowsMenuItem(item) {
  if (['/licence', '/parametres'].includes(item.to)) return true
  if (item.xelltekkOnly) return true
  if (isXelltekkAdmin() || auth.user?.licence?.licence_bypass) return true

  const licence = auth.user?.licence
  const modules = licence?.modules_autorises

  if (!licence?.configured || !Array.isArray(modules) || modules.length === 0) {
    return true
  }

  const module = item.businessKey ? 'clients' : item.permission?.split('.')?.[0]
  return !module || modules.includes(module)
}

function userHasPermission(permission) {
  const permissions = auth.user?.permissions?.flat
  return Array.isArray(permissions) && permissions.includes(permission)
}

function isXelltekkAdmin() {
  return userIsXelltekkAdmin(auth.user)
}

const companyLogoUrl = computed(() => {
  if (!company.logo) return ''
  if (company.logo.startsWith('http')) return `${company.logo}${company.logo.includes('') ? '&' : ''}v=${logoVersion.value}`
  return `${company.logo}${company.logo.includes('') ? '&' : ''}v=${logoVersion.value}`
})

const userPhotoUrl = computed(() => {
  const photo = auth.user?.photo
  if (!photo || hideUserPhoto.value) return ''
  if (photo.startsWith('http')) return photo
  return photo
})

function roleLabel(role) {
  return {
    admin: 'Administrateur',
    gerant: 'Gérant',
    commercial: 'Commercial',
    magasinier: 'Gestionnaire de stock',
    comptable: 'Comptable',
    caissier: 'Caissier',
  }[role] || role || ''
}

watch(
  () => auth.user?.photo,
  () => {
    hideUserPhoto.value = false
  }
)

async function loadCompanyIdentity() {
  try {
    const { data } = await api.get('/societe/identite')
    Object.assign(company, {
      nom: data.nom || 'Saytu Liggéey 2.0',
      logo: data.logo || '',
      devise_defaut: data.devise_defaut || 'XOF',
    })
    setCurrency(company.devise_defaut)
    logoVersion.value = Date.now()
  } catch (e) {
    company.logo = ''
  }
}

function handleCompanyLogoError() {
  company.logo = ''
}

function handleCompanyIdentityUpdated(event) {
  const detail = event.detail || {}
  Object.assign(company, {
    nom: detail.nom || company.nom,
    logo: detail.logo || '',
    devise_defaut: detail.devise_defaut || company.devise_defaut || 'XOF',
  })
  setCurrency(company.devise_defaut)
  logoVersion.value = Date.now()
}

const dashboardMenuItem = computed(() => {
  return menuItems.value.find(item => item.to === '/') || null
})

const menuGroupDefinitions = [
  {
    key: 'pilotage',
    label: 'Pilotage',
    icon: Sparkles,
    items: ['/pilotage', '/agenda', ...businessSections.pilotage.map(key => `/metier/${key}`)]
  },
  {
    key: 'ventes',
    label: 'Ventes',
    icon: Users,
    items: ['/clients', '/metier/contacts', '/prospection', '/devis', '/metier/commandes_clients', '/factures']
  },
  {
    key: 'services',
    label: 'Services & SAV',
    icon: BookOpen,
    items: businessSections.services.map(key => `/metier/${key}`)
  },
  {
    key: 'support_saytu',
    label: 'Support Saytu',
    icon: BookOpen,
    items: subscriberSections.map(([key]) => `/espace-client/${key}`)
  },
  {
    key: 'boutique',
    label: 'Caisse',
    icon: Wallet,
    items: ['/caisse']
  },
  {
    key: 'achats',
    label: 'Achats',
    icon: ShoppingCart,
    items: ['/achats']
  },
  {
    key: 'stock',
    label: 'Stock',
    icon: Boxes,
    items: ['/produits', '/categories-produits', '/entrepots', '/stock']
  },
  {
    key: 'analyse',
    label: 'Analyse',
    icon: Scale,
    items: ['/tresorerie-comptes', '/compta/plan', '/compta/grand-livre', '/compta/balance']
  },
  {
    key: 'comptabilite',
    label: 'Comptabilité',
    icon: BookOpen,
    items: ['/paiements', '/recouvrement', '/fournisseurs-reglements', '/compta/ecritures', '/depenses']
  },
  {
    key: 'rh',
    label: 'Ressources humaines',
    icon: Users,
    items: ['/rh']
  },
  {
    key: 'administration',
    label: 'Administration',
    icon: Settings,
    items: ['/leasing', '/utilisateurs', '/roles-permissions', '/licence', '/xelltekk-admin', '/securite', '/demarrage', '/importation']
  },
]

// Les réglages du noyau restent accessibles pour réactiver les rubriques métier.
menuGroupDefinitions.push({ key: 'configuration', label: 'Configuration', icon: Settings, items: ['/parametres', '/configuration/modules'] })

const groupedMenuItems = computed(() => {
  const visibleItems = menuItems.value

  return menuGroupDefinitions
    .map(group => ({
      ...group,
      items: [...new Set([...group.items, ...visibleItems.filter(item => item.moduleMenuGroup === group.key).map(item => item.to)])]
        .map(to => visibleItems.find(item => item.to === to))
        .filter(Boolean)
    }))
    .filter(group => group.items.length > 0)
})

function menuTarget(to) {
  if (typeof to !== 'string') {
    return {
      path: to?.path || '/',
      hash: to?.hash || '',
    }
  }

  const [pathAndQuery, hash] = to.split('#')
  return {
    path: pathAndQuery.split('?')[0] || '/',
    hash: hash ? `#${hash}` : '',
  }
}

function isActive(to) {
  const target = menuTarget(to)

  if (target.path === '/') return route.path === '/' && !target.hash
  if (!route.path.startsWith(target.path)) return false
  if (target.hash) return route.hash === target.hash
  if (target.path === '/aujourdhui' && route.hash) return false

  return true
}

function isGroupActive(group) {
  return group.items.some(item => isActive(item.to))
}

watch(
  [() => route.path, groupedMenuItems],
  () => {
    groupedMenuItems.value.forEach((group) => {
      if (isGroupActive(group)) openMenuGroups.value[group.key] = true
    })
  },
  { immediate: true }
)

function toggleMenuGroup(key) {
  openMenuGroups.value[key] = !openMenuGroups.value[key]
}

const pageTitle = computed(() => {
  return menuItems.value.find(item => isActive(item.to))?.label || (route.name === 'module-unavailable' ? 'Rubrique indisponible' : 'Saytu Liggéey')
})

const userInitials = computed(() => {
  const name = auth.user?.name || ''

  return name
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
})

const today = computed(() => {
  return new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
})

async function handleLogout() {
  inactivityLogoutRunning = true
  await quitterPleinEcran()
  await auth.logout()

  router.push({
    name: 'login'
  })
}

function markActivity() {
  if (!auth.isAuthenticated || inactivityLogoutRunning) return
  lastActivityAt.value = Date.now()
}

async function handleInactivityLogout() {
  if (inactivityLogoutRunning || !auth.isAuthenticated) return
  inactivityLogoutRunning = true

  await quitterPleinEcran()
  await auth.logout()

  router.push({
    name: 'login',
    query: { expired: '1' },
  })
}

function checkInactivity() {
  if (!auth.isAuthenticated || inactivityLogoutRunning) return

  if (Date.now() - lastActivityAt.value >= INACTIVITY_LIMIT_MS) {
    handleInactivityLogout()
  }
}

function startInactivityWatcher() {
  lastActivityAt.value = Date.now()
  inactivityLogoutRunning = false

  inactivityEvents.forEach((eventName) => {
    window.addEventListener(eventName, markActivity, { passive: true })
  })

  inactivityCheckTimer = window.setInterval(checkInactivity, INACTIVITY_CHECK_MS)
}

function stopInactivityWatcher() {
  inactivityEvents.forEach((eventName) => {
    window.removeEventListener(eventName, markActivity)
  })

  if (inactivityCheckTimer) {
    window.clearInterval(inactivityCheckTimer)
    inactivityCheckTimer = null
  }
}

async function entrerPleinEcran() {
  if (typeof document === 'undefined' || document.fullscreenElement) return
  try {
    await document.documentElement.requestFullscreen()
  } catch (e) {
    // Le navigateur peut exiger une action utilisateur.
  } finally {
    syncFullscreenState()
  }
}

async function quitterPleinEcran() {
  if (typeof document === 'undefined' || !document.fullscreenElement) return
  try {
    await document.exitFullscreen()
  } catch (e) {}
}

function syncFullscreenState() {
  isFullscreen.value = !!document.fullscreenElement
}

function toggleSidebar() {
  if (!isDesktop.value) {
    mobileSidebarOpen.value = !mobileSidebarOpen.value
    return
  }

  sidebarOpen.value = !sidebarOpen.value
}

function handleResize() {
  if (isDesktop.value) {
    mobileSidebarOpen.value = false
  }

  if (isMobile.value) {
    sidebarOpen.value = true
  }
}

// ===== Raccourci clavier global Ctrl+K / Cmd+K =====
function handleGlobalKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    showCommandPalette.value = true
  }
}

watch(
  () => route.fullPath,
  async () => {
    mobileSidebarOpen.value = false
    await nextTick()
    syncAmountTableNotes(document)
  }
)

function handleCurrencyChanged() {
  syncAmountTableNotes(document)
}

// Ferme les fenêtres d'un module devenu indisponible sans ouvrir une route bloquée.
function discardUnavailableWindow(windowItem) {
  window.dispatchEvent(new CustomEvent('app-modal:close', { detail: { id: windowItem.id } }))
  dock.unregister(windowItem.id)
}

async function restoreMinimizedWindow(windowItem) {
  if (windowItem.route && !modules.allowsPath(windowItem.route)) { discardUnavailableWindow(windowItem); return }
  if (windowItem.route && route.fullPath !== windowItem.route) {
    await router.push(windowItem.route)
    await nextTick()
  }

  window.dispatchEvent(new CustomEvent('app-modal:restore', {
    detail: { id: windowItem.id },
  }))
}

async function closeMinimizedWindow(windowItem) {
  await restoreMinimizedWindow(windowItem)
  await nextTick()

  window.dispatchEvent(new CustomEvent('app-modal:close', {
    detail: { id: windowItem.id },
  }))
}

function startAmountTableObserver() {
  syncAmountTableNotes(document)
  amountTableObserver = new MutationObserver(() => {
    window.requestAnimationFrame(() => syncAmountTableNotes(document))
  })
  amountTableObserver.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('currency:changed', handleCurrencyChanged)
  document.addEventListener('change', handleCurrencyChanged, true)
}

function stopAmountTableObserver() {
  amountTableObserver?.disconnect()
  amountTableObserver = null
  window.removeEventListener('currency:changed', handleCurrencyChanged)
  document.removeEventListener('change', handleCurrencyChanged, true)
}

// Une panne temporaire laisse les droits en attente jusqu'au prochain signal contrôlé.
let pendingModuleGrantRefresh = false
let moduleGrantRefreshRunning = false
let moduleGrantRefreshSequence = 0
let lastModuleGrantRetryAt = 0
let moduleGrantRefreshAlive = true

// Réessaie sans requêtes concurrentes et espace les reprises après plusieurs échecs.
async function refreshModuleGrants(retry = false) {
  if (!pendingModuleGrantRefresh || moduleGrantRefreshRunning || !moduleGrantRefreshAlive
    || !auth.isAuthenticated || !route.meta.requiresAuth || route.meta.guest) return
  if (retry && Date.now() - lastModuleGrantRetryAt < 5000) return
  if (retry) lastModuleGrantRetryAt = Date.now()
  const sequence = moduleGrantRefreshSequence
  moduleGrantRefreshRunning = true
  try {
    await auth.fetchMe({ preserveSessionOnTransientError: true })
    if (moduleGrantRefreshAlive && sequence === moduleGrantRefreshSequence) pendingModuleGrantRefresh = false
  } catch (error) {
    // Les 401/403 suivent le traitement de session existant ; seules les pannes temporaires sont reprises.
    const status = error.response?.status
    if (status && status !== 429 && status < 500) pendingModuleGrantRefresh = false
  } finally { moduleGrantRefreshRunning = false }
}

// Le retour sur la fenêtre est un signal de reprise, jamais une boucle de tentatives immédiates.
function retryPendingModuleGrants() { if (pendingModuleGrantRefresh) void refreshModuleGrants(true) }
watch(() => modules.checkedAt, () => { if (!modules.error) retryPendingModuleGrants() })

// Réagit aussi lorsque la désactivation provient d'une autre session administrateur.
watch(() => [modules.tenantId, modules.revision, moduleAvailabilitySignature(modules.context)], (current, previous) => {
  for (const item of [...dock.windows.value]) {
    if (item.route && !modules.allowsPath(item.route)) discardUnavailableWindow(item)
  }
  if (!modules.allowsPath(route.path)) void router.replace({ name: 'module-unavailable' })
  // Le payload peut avoir masqué des droits dormants : recharge-les après une vraie révision.
  if (previous && String(previous[0]) === String(current[0]) && (previous[1] !== current[1] || previous[2] !== current[2])) {
    moduleGrantRefreshSequence++
    pendingModuleGrantRefresh = true
    lastModuleGrantRetryAt = 0
    void refreshModuleGrants()
  }
}, { flush: 'post' })

// Une nouvelle session utilise son propre contexte, sans conserver les écouteurs précédents.
watch(() => moduleSessionIdentity(auth.user), identity => {
  if (identity) { modules.startSynchronization({ isActive: () => auth.isAuthenticated && !!route.meta.requiresAuth && !route.meta.guest }); void modules.fetchContext({ force: true }) }
  else modules.stopSynchronization()
})

onMounted(() => {
  window.addEventListener('focus', retryPendingModuleGrants)
  modules.startSynchronization({ isActive: () => auth.isAuthenticated && !!route.meta.requiresAuth && !route.meta.guest })
  applyTheme()
  loadCompanyIdentity()
  syncFullscreenState()
  if (auth.user?.role === 'caissier') {
    entrerPleinEcran()
  }
  startInactivityWatcher()
  window.addEventListener('resize', handleResize)
  document.addEventListener('fullscreenchange', syncFullscreenState)
  document.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('societe:updated', handleCompanyIdentityUpdated)
  startAmountTableObserver()
})

onBeforeUnmount(() => {
  moduleGrantRefreshAlive = false
  pendingModuleGrantRefresh = false
  window.removeEventListener('focus', retryPendingModuleGrants)
  modules.stopSynchronization()
  window.removeEventListener('resize', handleResize)
  document.removeEventListener('fullscreenchange', syncFullscreenState)
  document.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('societe:updated', handleCompanyIdentityUpdated)
  stopAmountTableObserver()
  stopInactivityWatcher()
})
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: all 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}
</style>
