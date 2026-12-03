import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useModulesStore } from '@/stores/modules'
import { mayManageModules } from '@/module-system/modulePolicy.mjs'
import { isXelltekkAdmin } from '@/utils/platformAccess'
import { businessPermission } from '@/utils/businessModules'
import { leasingComparisonLocation } from '@/services/leasingNavigation.mjs'

const routes = [
  {
    path: '/portail-clients', name: 'customer-portal',
    component: () => import('@/views/CustomerPortalView.vue'), meta: { guest: true },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { guest: true },
  },
  {
    path: '/decouvrir',
    name: 'decouvrir',
    component: () => import('@/views/MarketingLandingView.vue'),
    meta: { guest: true },
  },
  {
    path: '/offres',
    name: 'offres',
    component: () => import('@/views/MarketingOffersView.vue'),
    meta: { guest: true },
  },
  {
    path: '/conditions-commerciales',
    name: 'conditions-commerciales',
    component: () => import('@/views/MarketingTermsView.vue'),
    meta: { guest: true },
  },
  {
    path: '/conditions',
    redirect: { name: 'conditions-commerciales' },
  },
  {
    path: '/tarifs',
    redirect: { name: 'offres' },
  },
  {
    path: '/',
    component: () => import('@/layouts/AppLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      { path: 'metier', name: 'business-home', component: () => import('@/views/BusinessModuleView.vue') },
      { path: 'metier/:module', name: 'business-list', component: () => import('@/views/BusinessModuleView.vue') },
      { path: 'metier/:module/:id', name: 'business-detail', component: () => import('@/views/BusinessModuleView.vue') },
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
      },
      {
        path: 'dashboard',
        redirect: { name: 'dashboard' },
      },
      {
        path: 'pilotage',
        name: 'pilotage',
        component: () => import('@/views/PilotageView.vue'),
      },
      {
        path: 'aujourdhui',
        redirect: { name: 'pilotage' },
      },
      {
        path: 'gerant',
        redirect: { name: 'pilotage', query: { tab: 'gerant' } },
      },
      {
        path: 'agenda',
        name: 'agenda',
        component: () => import('@/views/AgendaView.vue'),
      },
      {
        path: 'agenda/depenses',
        name: 'agenda-depenses',
        component: () => import('@/views/RecurringExpensesView.vue'),
      },
      {
        path: 'agenda/nouveau',
        name: 'agenda-rdv-create',
        component: () => import('@/views/AgendaRdvDetailView.vue'),
      },
      {
        path: 'agenda/evenements/:id',
        name: 'agenda-event-detail',
        component: () => import('@/views/AgendaEventDetailView.vue'),
      },
      {
        path: 'clients',
        name: 'clients',
        component: () => import('@/views/ClientsView.vue'),
      },
      {
        path: 'clients/nouveau',
        name: 'client-create',
        component: () => import('@/views/ClientDetailView.vue'),
      },
      {
        path: 'clients/:id',
        name: 'client-detail',
        component: () => import('@/views/ClientDetailView.vue'),
      },
      {
        path: 'prospection',
        name: 'prospection',
        component: () => import('@/views/ProspectionView.vue'),
      },
      {
        path: 'prospection/suivi',
        name: 'commercial-followup',
        component: () => import('@/views/CommercialFollowupView.vue'),
      },
      {
        path: 'prospection/actions/nouveau',
        name: 'prospection-action-create',
        component: () => import('@/views/ProspectionActionDetailView.vue'),
      },
      {
        path: 'prospection/actions/:id',
        name: 'prospection-action-detail',
        component: () => import('@/views/ProspectionActionDetailView.vue'),
      },
      {
        path: 'prospection/objectifs/nouveau',
        name: 'prospection-objectif-create',
        component: () => import('@/views/ProspectionObjectifDetailView.vue'),
      },
      {
        path: 'prospection/objectifs/:id',
        name: 'prospection-objectif-detail',
        component: () => import('@/views/ProspectionObjectifDetailView.vue'),
      },
      {
        path: 'prospection/nouveau',
        name: 'prospect-create',
        component: () => import('@/views/ProspectDetailView.vue'),
      },
      {
        path: 'prospection/:id',
        name: 'prospect-detail',
        component: () => import('@/views/ProspectDetailView.vue'),
      },
      {
        path: 'produits',
        name: 'produits',
        component: () => import('@/views/ProduitsView.vue'),
      },
      {
        path: 'produits/nouveau',
        name: 'produit-create',
        component: () => import('@/views/ProduitDetailView.vue'),
      },
      {
        path: 'produits/:id',
        name: 'produit-detail',
        component: () => import('@/views/ProduitDetailView.vue'),
      },
      {
        path: 'categories-produits',
        name: 'categories-produits',
        component: () => import('@/views/CategoriesProduitsView.vue'),
      },
      {
        path: 'categories-produits/nouveau',
        name: 'categorie-produit-create',
        component: () => import('@/views/CategorieProduitDetailView.vue'),
      },
      {
        path: 'categories-produits/:id',
        name: 'categorie-produit-detail',
        component: () => import('@/views/CategorieProduitDetailView.vue'),
      },
      {
        path: 'devis',
        name: 'devis',
        component: () => import('@/views/DevisView.vue'),
      },
      {
        path: 'devis/nouveau',
        name: 'devis-create',
        component: () => import('@/views/DevisDetailView.vue'),
      },
      {
        path: 'devis/:id',
        name: 'devis-detail',
        component: () => import('@/views/DevisDetailView.vue'),
      },
      {
        path: 'factures',
        name: 'factures',
        component: () => import('@/views/FacturesView.vue'),
      },
      {
        path: 'factures/nouveau',
        name: 'facture-create',
        component: () => import('@/views/FactureDetailView.vue'),
      },
      {
        path: 'factures/:id',
        name: 'facture-detail',
        component: () => import('@/views/FactureDetailView.vue'),
      },
      {
        path: 'paiements',
        name: 'paiements',
        component: () => import('@/views/PaiementsView.vue'),
      },
      {
        path: 'paiements/nouveau',
        name: 'paiement-create',
        component: () => import('@/views/PaiementDetailView.vue'),
      },
      {
        path: 'recouvrement',
        name: 'recouvrement',
        component: () => import('@/views/RecouvrementView.vue'),
      },
      {
        path: 'recouvrement/factures/:id',
        name: 'recouvrement-detail',
        component: () => import('@/views/RecouvrementDetailView.vue'),
      },
      {
        path: 'achats',
        name: 'achats',
        component: () => import('@/views/AchatsView.vue'),
      },
      {
        path: 'achats/demandes/nouveau',
        name: 'achat-demande-create',
        component: () => import('@/views/AchatDemandeDetailView.vue'),
      },
      {
        path: 'achats/demandes/:id',
        name: 'achat-demande-detail',
        component: () => import('@/views/AchatDemandeDetailView.vue'),
      },
      {
        path: 'achats/commandes/nouveau',
        name: 'achat-commande-create',
        component: () => import('@/views/AchatCommandeDetailView.vue'),
      },
      {
        path: 'achats/commandes/:id/reception',
        name: 'achat-reception-create',
        component: () => import('@/views/AchatReceptionDetailView.vue'),
      },
      {
        path: 'achats/commandes/:id/facture',
        name: 'achat-facture-create',
        component: () => import('@/views/AchatFactureDetailView.vue'),
      },
      {
        path: 'achats/commandes/:commandeId/receptions/:receptionId/retour',
        name: 'achat-retour-create',
        component: () => import('@/views/AchatRetourDetailView.vue'),
      },
      {
        path: 'achats/commandes/:commandeId/retours/:retourId/avoir',
        name: 'achat-avoir-create',
        component: () => import('@/views/AchatAvoirDetailView.vue'),
      },
      {
        path: 'achats/rapports',
        name: 'achat-rapports',
        component: () => import('@/views/AchatRapportsView.vue'),
      },
      {
        path: 'achats/fournisseurs/:id/360',
        name: 'achat-fournisseur-360',
        component: () => import('@/views/AchatFournisseur360View.vue'),
      },
      {
        path: 'achats/commandes/:id',
        name: 'achat-commande-detail',
        component: () => import('@/views/AchatCommandeDetailView.vue'),
      },
      {
        path: 'leasing',
        name: 'leasing',
        component: () => import('@/views/LeasingView.vue'),
      },
      {
        path: 'leasing/comparaison',
        name: 'leasing-comparaison',
        redirect: to => ({ ...leasingComparisonLocation(to.query), hash: to.hash }),
      },
      {
        path: 'leasing/imprimantes/nouveau',
        name: 'leasing-imprimante-create',
        component: () => import('@/views/LeasingImprimanteDetailView.vue'),
      },
      {
        path: 'leasing/imprimantes/:id',
        name: 'leasing-imprimante-detail',
        component: () => import('@/views/LeasingImprimanteDetailView.vue'),
      },
      {
        path: 'leasing/contrats/nouveau',
        name: 'leasing-contrat-create',
        component: () => import('@/views/LeasingContratDetailView.vue'),
      },
      {
        path: 'leasing/releves/nouveau',
        name: 'leasing-releve-create',
        redirect: to => ({ ...leasingComparisonLocation(to.query), hash: to.hash }),
      },
      {
        path: 'leasing/interventions/nouveau',
        name: 'leasing-intervention-create',
        component: () => import('@/views/LeasingInterventionDetailView.vue'),
      },
      {
        path: 'leasing/interventions/:id',
        name: 'leasing-intervention-detail',
        component: () => import('@/views/LeasingInterventionDetailView.vue'),
      },
      {
        path: 'fournisseurs-reglements',
        name: 'fournisseurs-reglements',
        component: () => import('@/views/FournisseurReglementsView.vue'),
      },
      {
        path: 'fournisseurs-reglements/factures/nouveau',
        name: 'fournisseur-facture-create',
        component: () => import('@/views/FournisseurFactureDetailView.vue'),
      },
      {
        path: 'fournisseurs-reglements/factures/:id',
        name: 'fournisseur-facture-detail',
        component: () => import('@/views/FournisseurFactureDetailView.vue'),
      },
      {
        path: 'fournisseurs-reglements/reglements/nouveau',
        name: 'fournisseur-reglement-create',
        component: () => import('@/views/FournisseurReglementDetailView.vue'),
      },
      {
        path: 'fournisseurs-reglements/fournisseurs/:id/situation',
        name: 'fournisseur-situation-detail',
        component: () => import('@/views/FournisseurSituationDetailView.vue'),
      },
      {
        path: 'depenses',
        name: 'depenses',
        component: () => import('@/views/DepensesView.vue'),
      },
      {
        path: 'depenses/nouveau',
        name: 'depense-create',
        component: () => import('@/views/DepenseDetailView.vue'),
      },
      {
        path: 'depenses/:id',
        name: 'depense-detail',
        component: () => import('@/views/DepenseDetailView.vue'),
      },
      {
        path: 'tresorerie-comptes',
        name: 'tresorerie-comptes',
        component: () => import('@/views/TresorerieComptesView.vue'),
      },
      {
        path: 'tresorerie-comptes/nouveau',
        name: 'tresorerie-compte-create',
        component: () => import('@/views/TresorerieCompteDetailView.vue'),
      },
      {
        path: 'tresorerie-comptes/:id',
        name: 'tresorerie-compte-detail',
        component: () => import('@/views/TresorerieCompteDetailView.vue'),
      },
      {
        path: 'tresorerie-comptes/:id/rapprochement',
        name: 'tresorerie-rapprochement-create',
        component: () => import('@/views/TresorerieRapprochementDetailView.vue'),
      },
      {
        path: 'caisse',
        name: 'caisse',
        component: () => import('@/views/CaisseView.vue'),
      },
      {
        path: 'entrepots',
        name: 'entrepots',
        component: () => import('@/views/EntrepotsView.vue'),
      },
      {
        path: 'entrepots/nouveau',
        name: 'entrepot-create',
        component: () => import('@/views/EntrepotDetailView.vue'),
      },
      {
        path: 'entrepots/:id',
        name: 'entrepot-detail',
        component: () => import('@/views/EntrepotDetailView.vue'),
      },
      {
        path: 'stock',
        name: 'stock',
        component: () => import('@/views/StockView.vue'),
      },
      {
        path: 'stock/mouvements/:type',
        name: 'stock-mouvement-create',
        component: () => import('@/views/StockMouvementDetailView.vue'),
      },
      {
        path: 'stock/series/nouveau',
        name: 'stock-serie-create',
        component: () => import('@/views/StockSerieDetailView.vue'),
      },
      {
        path: 'stock/:stockId/deplacement',
        name: 'stock-deplacement-create',
        component: () => import('@/views/StockDeplacementDetailView.vue'),
      },
      {
        path: 'stock/:stockId/transfert',
        name: 'stock-transfert-create',
        component: () => import('@/views/StockTransfertDetailView.vue'),
      },
      {
        path: 'compta/plan',
        name: 'compta-plan',
        component: () => import('@/views/PlanComptableView.vue'),
      },
      {
        path: 'compta/ecritures',
        name: 'compta-ecritures',
        component: () => import('@/views/EcrituresView.vue'),
      },
      {
        path: 'compta/ecritures/:id',
        name: 'compta-ecriture-detail',
        component: () => import('@/views/EcritureDetailView.vue'),
      },
      {
        path: 'ecritures',
        redirect: { name: 'compta-ecritures' },
      },
      {
        path: 'compta/grand-livre',
        name: 'compta-grand-livre',
        component: () => import('@/views/GrandLivreView.vue'),
      },
      {
        path: 'compta/balance',
        name: 'compta-balance',
        component: () => import('@/views/BalanceView.vue'),
      },
      {
        path: 'configuration/modules',
        name: 'configuration-modules',
        component: () => import('@/views/configuration/ModulesView.vue'),
      },
      {
        path: 'module-indisponible',
        name: 'module-unavailable',
        component: () => import('@/module-system/ModuleUnavailableView.vue'),
      },
      {
        path: 'parametres',
        name: 'parametres',
        component: () => import('@/views/ParametresView.vue'),
      },
      {
        path: 'demarrage',
        name: 'onboarding',
        component: () => import('@/views/OnboardingView.vue'),
      },
      {
        path: 'importation',
        name: 'data-imports',
        component: () => import('@/views/DataImportView.vue'),
      },
      {
        path: 'utilisateurs',
        name: 'utilisateurs',
        component: () => import('@/views/UtilisateursView.vue'),
      },
      {
        path: 'utilisateurs/nouveau',
        name: 'utilisateur-create',
        component: () => import('@/views/UtilisateurDetailView.vue'),
      },
      {
        path: 'utilisateurs/:id',
        name: 'utilisateur-detail',
        component: () => import('@/views/UtilisateurDetailView.vue'),
      },
      {
        path: 'roles-permissions',
        name: 'roles-permissions',
        component: () => import('@/views/RolesPermissionsView.vue'),
      },
      {
        path: 'licence',
        name: 'licence',
        component: () => import('@/views/LicenceView.vue'),
      },
      {
        path: 'espace-client/:section(contrats|tickets|connaissances)',
        name: 'espace-client',
        component: () => import('@/views/SubscriberPortalView.vue'),
      },
      {
        path: 'xelltekk-admin',
        name: 'xelltekk-admin',
        component: () => import('@/views/XelltekkAdminView.vue'),
      },
      {
        path: 'securite',
        name: 'securite',
        component: () => import('@/views/SecuriteView.vue'),
      },
      {
        path: 'activites',
        redirect: { name: 'pilotage', query: { tab: 'activites' } },
      },
      {
        path: 'notifications',
        name: 'notifications',
        component: () => import('@/views/NotificationsView.vue'),
      },
      {
        path: 'rh',
        name: 'rh',
        component: () => import('@/views/RhView.vue'),
      },
      {
        path: 'rh/conges/nouveau',
        name: 'rh-conge-create',
        component: () => import('@/views/RhCongeDetailView.vue'),
      },
      {
        path: 'rh/employes/nouveau',
        name: 'rh-employe-create',
        component: () => import('@/views/RhEmployeDetailView.vue'),
      },
      {
        path: 'rh/employes/:id',
        name: 'rh-employe-detail',
        component: () => import('@/views/RhEmployeDetailView.vue'),
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) {
      return {
        el: to.hash,
        top: 24,
        behavior: 'smooth',
      }
    }

    return false
  },
})

// Mapping route → rôles autorisés
const routeRoles = {
  '/configuration/modules': ['admin'],
  '/clients': ['admin', 'gerant', 'commercial', 'comptable'],
  '/pilotage': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable', 'caissier'],
  '/aujourdhui': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable', 'caissier'],
  '/gerant': ['admin', 'gerant'],
  '/agenda': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable', 'caissier'],
  '/prospection': ['admin', 'gerant', 'commercial'],
  '/produits': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable'],
  '/categories-produits': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable'],
  '/entrepots': ['admin', 'gerant', 'magasinier', 'comptable'],
  '/stock': ['admin', 'gerant', 'magasinier', 'comptable'],
  '/devis': ['admin', 'gerant', 'commercial', 'comptable'],
  '/factures': ['admin', 'gerant', 'commercial', 'comptable'],
  '/paiements': ['admin', 'gerant', 'comptable', 'caissier'],
  '/recouvrement': ['admin', 'gerant', 'commercial', 'comptable'],
  '/achats': ['admin', 'gerant', 'magasinier', 'comptable'],
  '/leasing': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable'],
  '/fournisseurs-reglements': ['admin', 'gerant', 'comptable'],
  '/depenses': ['admin', 'gerant', 'comptable', 'caissier', 'commercial', 'magasinier'],
  '/tresorerie-comptes': ['admin', 'gerant', 'comptable'],
  '/caisse': ['admin', 'gerant', 'comptable', 'caissier'],
  '/compta': ['admin', 'gerant', 'comptable'],
  '/utilisateurs': ['admin'],
  '/roles-permissions': ['admin'],
  '/licence': ['admin'],
  '/xelltekk-admin': ['admin'],
  '/securite': ['admin'],
  '/activites': ['admin', 'gerant'],
  '/notifications': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable', 'caissier'],
  '/rh': ['admin', 'gerant', 'commercial', 'magasinier', 'comptable'],
  '/parametres': ['admin', 'gerant'],
  '/demarrage': ['admin'],
  '/importation': ['admin'],
}

const routePermissions = {
  '/configuration/modules': 'modules.manage',
  '/clients': 'clients.view',
  '/pilotage': 'pilotage.view',
  '/aujourdhui': 'pilotage.view',
  '/gerant': 'pilotage.view',
  '/agenda': 'agenda.view',
  '/prospection': 'prospection.view',
  '/produits': 'produits.view',
  '/categories-produits': 'produits.view',
  '/entrepots': 'stock.view',
  '/stock': 'stock.view',
  '/devis': 'devis.view',
  '/factures': 'factures.view',
  '/paiements': 'paiements.view',
  '/recouvrement': 'recouvrement.view',
  '/achats': 'achats.view',
  '/leasing': 'leasing.view',
  '/fournisseurs-reglements': 'fournisseurs_reglements.view',
  '/depenses': 'depenses.view',
  '/tresorerie-comptes': 'tresorerie.view',
  '/caisse': 'caisse.view',
  '/compta': 'comptabilite.view',
  '/utilisateurs': 'utilisateurs.view',
  '/roles-permissions': 'access_control.view',
  '/licence': 'licence.view',
  '/xelltekk-admin': 'xelltekk_admin.view',
  '/securite': 'access_control.view',
  '/activites': 'activites.view',
  '/notifications': 'notifications.view',
  '/rh': 'rh.view',
  '/parametres': 'parametres.view',
  '/demarrage': 'dashboard.view',
}

function shouldOpenOnboarding(user) {
  return roleForAccess(user) === 'admin'
    && user?.onboarding?.enabled
    && !user.onboarding.completed
    && !user?.tenant?.is_platform
    && !isXelltekkAdmin(user)
}

function homeRouteForUser(user) {
  if (roleForAccess(user) === 'caissier') return 'caisse'
  if (shouldOpenOnboarding(user)) return 'onboarding'
  return 'dashboard'
}

function roleForAccess(user) {
  return user?.base_role || user?.role
}

function hasPermission(user, permission) {
  if (!permission) return false
  if (roleForAccess(user) === 'admin') return true
  return Array.isArray(user?.permissions?.flat) && user.permissions.flat.includes(permission)
}

function licenceAllowsRoute(user, permission) {
  if (!permission || ['licence.view', 'xelltekk_admin.view', 'parametres.view', 'modules.manage'].includes(permission)) return true
  if (isXelltekkAdmin(user) || user?.licence?.licence_bypass) return true

  const licence = user?.licence
  const modules = licence?.modules_autorises

  if (!licence?.configured || !Array.isArray(modules) || modules.length === 0) {
    return true
  }

  return modules.includes(permission.split('.')[0])
}

router.beforeEach(async (to, from, next) => {
  const auth = useAuthStore()

  // 1) Route invité (login) → toujours libre
  if (to.meta.guest) {
    // Aucune synchronisation privée ne doit continuer dans un portail ou une page publique.
    useModulesStore().stopSynchronization()
    // Si déjà connecté, on l'envoie au dashboard
    if (auth.isAuthenticated && to.name === 'login') {
      return next({ name: homeRouteForUser(auth.user) })
    }
    return next()
  }

  if (to.meta.requiresAuth && ! auth.sessionChecked) {
    try {
      await auth.fetchMe()
    } catch (error) {
      return next({ name: 'login' })
    }
  }

  // 2) Route protégée + non connecté → vers login
  if (to.meta.requiresAuth && ! auth.isAuthenticated) {
    try {
      await auth.fetchMe()
    } catch (error) {
      return next({ name: 'login' })
    }
  }

  // Le portail invité sort avant cette étape : aucun contexte privé n'y est chargé.
  const modules = useModulesStore()
  if (to.meta.requiresAuth) await modules.fetchContext()
  if (to.name === 'configuration-modules' && !mayManageModules(auth.user)) {
    return next({ name: homeRouteForUser(auth.user) })
  }
  // L’espace reste navigable quand la société désactive sa page d’accueil.
  if (to.name === 'dashboard' && !modules.allowsPath(to.path)) {
    const user = auth.user
    if (roleForAccess(user) === 'caissier' && modules.allowsPath('/caisse') && licenceAllowsRoute(user, 'caisse.view')) {
      return next({ name: 'caisse' })
    }
    if (mayManageModules(user)) return next({ name: 'configuration-modules' })
  }

  // Le rôle administrateur ne contourne jamais la désactivation d'un module.
  if (to.meta.requiresAuth && !modules.allowsPath(to.path)) {
    return next({ name: 'module-unavailable' })
  }

  // 3) Vérification du rôle pour cette route
  const role = roleForAccess(auth.user)
  const directRole = auth.user?.role
  if (to.path === '/metier' || to.path.startsWith('/metier/')) {
    if (!licenceAllowsRoute(auth.user, 'clients.view') || (to.params.module && !businessPermission(auth.user, to.params.module))) {
      return next({ name: role === 'caissier' ? 'caisse' : 'dashboard' })
    }
  }
  if (to.path.startsWith('/importation') && role !== 'admin' && directRole !== 'admin') {
    return next({ name: role === 'caissier' ? 'caisse' : 'dashboard' })
  }
  if (to.name === 'licence' && isXelltekkAdmin(auth.user)) {
    return next({ name: 'xelltekk-admin' })
  }

  if (to.name === 'espace-client' && (!auth.user?.tenant?.has_subscription_account
      || auth.user.tenant.is_platform || !['admin', 'gerant'].includes(role))) {
    return next({ name: role === 'caissier' ? 'caisse' : 'dashboard' })
  }

  if (to.path.startsWith('/xelltekk-admin') && !isXelltekkAdmin(auth.user)) {
    return next({ name: role === 'caissier' ? 'caisse' : 'dashboard' })
  }

  if (role === 'caissier' && to.path === '/' && modules.allowsPath('/caisse')) {
    return next({ name: 'caisse' })
  }
  if (role) {
    const prefix = Object.keys(routeRoles).find(p => to.path.startsWith(p))
    if (prefix) {
      const allowedRoles = routeRoles[prefix]
      if (! allowedRoles.includes(role) && ! allowedRoles.includes(directRole) && !hasPermission(auth.user, routePermissions[prefix])) {
        // Pas autorisé → vers le dashboard (évite la boucle car dashboard est libre)
        if (to.name !== 'dashboard') {
          return next({ name: role === 'caissier' ? 'caisse' : 'dashboard' })
        }
      }

      if (
        auth.user?.licence?.configured
        && auth.user.licence.is_blocking
        && !isXelltekkAdmin(auth.user)
        && !['licence', 'configuration-modules'].includes(to.name)
      ) {
        return next({ name: role === 'admin' ? 'licence' : 'dashboard' })
      }

      if (!licenceAllowsRoute(auth.user, routePermissions[prefix])) {
        return next({ name: role === 'admin' ? 'licence' : 'dashboard' })
      }
    }
  }

  // 4) Tout va bien
  next()
})

export default router
