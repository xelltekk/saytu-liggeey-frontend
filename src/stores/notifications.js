import { defineStore } from 'pinia'
import api from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useModulesStore } from '@/stores/modules'
import { moduleSessionIdentity } from '@/module-system/modulePolicy.mjs'
import { contributionContextSignature, moduleContributionIsAvailable, notificationIsAvailable, notificationOwners } from '@/module-system/moduleContributions.mjs'

const BADGES_CACHE_MS = 20000
const DETAILS_CACHE_MS = 20000

// Initialise toutes les catégories connues, sans réutiliser un état d'une autre société.
function emptyDetails() {
  return { factures_retard: [], devis_attente: [], stock_alerte: [], demandes_validation: [],
    rh_alertes: [], achats: [], alertes_intelligentes: [], portail_clients: [] }
}

// Les catégories affichées et le total sont calculés à partir du même ensemble.
function emptyBadges() { return Object.fromEntries(Object.keys(emptyDetails()).map(key => [key, 0])) }

export const useNotificationsStore = defineStore('notifications', {
  state: () => ({
    rawBadges: emptyBadges(), rawDetails: emptyDetails(), sessionKey: '', generation: 0,
    badgesSignature: '', loading: false, loadingBadges: false, loadingDetails: false,
    lastFetch: null, lastBadgesFetch: null, lastDetailsFetch: null,
    badgesRequest: 0, detailsRequest: 0, detailsError: '', pendingReads: [],
  }),
  actions: {
    // Un changement d'utilisateur ou de société invalide aussi les réponses déjà en vol.
    ensureSession() {
      const identity = moduleSessionIdentity(useAuthStore().user)
      if (identity !== this.sessionKey) {
        this.generation++
        this.sessionKey = identity
        this.rawBadges = emptyBadges(); this.rawDetails = emptyDetails(); this.badgesSignature = ''
        this.loading = false; this.loadingBadges = false; this.loadingDetails = false
        this.lastFetch = null; this.lastBadgesFetch = null; this.lastDetailsFetch = null
        this.detailsError = ''; this.pendingReads = []
      }
      return identity
    },

    // Recharge les compteurs sans laisser une réponse de l'ancienne session les remplacer.
    async fetchBadges({ force = false } = {}) {
      if (!this.ensureSession() || (this.loadingBadges && !force)) return
      if (!force && this.lastBadgesFetch && Date.now() - this.lastBadgesFetch < BADGES_CACHE_MS) return
      const generation = this.generation
      const request = ++this.badgesRequest
      const signature = contributionContextSignature(useModulesStore().context, useAuthStore().user)
      this.loadingBadges = true
      try {
        const { data } = await api.get('/notifications/badges')
        if (generation !== this.generation || request !== this.badgesRequest) return
        this.rawBadges = { ...emptyBadges(), ...data }
        this.badgesSignature = signature
        this.lastFetch = new Date(); this.lastBadgesFetch = Date.now()
      } catch (error) { if (generation === this.generation) console.error('Erreur badges notifications', error) }
      finally { if (generation === this.generation && request === this.badgesRequest) this.loadingBadges = false }
    },

    // Les détails bruts restent en mémoire ; leur projection retire immédiatement les contributions OFF.
    async fetchDetails({ force = false } = {}) {
      if (!this.ensureSession() || (this.loadingDetails && !force)) return
      if (!force && this.lastDetailsFetch && Date.now() - this.lastDetailsFetch < DETAILS_CACHE_MS) return
      const generation = this.generation
      const request = ++this.detailsRequest
      this.detailsError = ''
      this.loading = true; this.loadingDetails = true
      try {
        const { data } = await api.get('/notifications/details')
        if (generation !== this.generation || request !== this.detailsRequest) return
        this.rawDetails = { ...emptyDetails(), ...data }
        this.lastDetailsFetch = Date.now()
      } catch {
        if (generation === this.generation && request === this.detailsRequest) this.detailsError = 'Impossible d’actualiser les notifications.'
      } finally {
        if (generation === this.generation && request === this.detailsRequest) {
          this.loading = false; this.loadingDetails = false
        }
      }
    },

    // Retire les alertes dès la confirmation et invalide les réponses antérieures.
    async markRead(key) { return this.markReadMany([key]) },
    async markReadMany(keys) {
      if (!this.ensureSession()) return false
      const selected = [...new Set(keys.filter(key => typeof key === 'string' && key))]
      if (!selected.length || selected.some(key => this.pendingReads.includes(key))) return false
      const generation = this.generation
      this.pendingReads.push(...selected)
      try {
        await api.post('/notifications/read', selected.length === 1 ? { key: selected[0] } : { keys: selected })
        this.ensureSession()
        if (generation !== this.generation) return false
        const read = new Set(selected)
        for (const [group, items] of Object.entries(this.rawDetails)) {
          if (!Array.isArray(items)) continue
          const remaining = items.filter(item => !read.has(item.key))
          const removed = items.length - remaining.length
          this.rawDetails[group] = remaining
          if (removed) this.rawBadges[group] = Math.max(0, (Number(this.rawBadges[group]) || 0) - removed)
        }
        // Un rafraîchissement forcé prend la main même si une requête est déjà en cours.
        void this.fetchBadges({ force: true })
        void this.fetchDetails({ force: true })
        return true
      } catch {
        return false
      } finally {
        if (generation === this.generation) this.pendingReads = this.pendingReads.filter(key => !selected.includes(key))
      }
    },
  },
  getters: {
    details(state) {
      const user = useAuthStore().user, context = useModulesStore().context
      if (state.sessionKey !== moduleSessionIdentity(user)) return emptyDetails()
      return Object.fromEntries(Object.entries(state.rawDetails).map(([group, items]) => [group,
        Array.isArray(items) ? items.filter(item => notificationIsAvailable(context, item, group, user)) : []]))
    },
    badges(state) {
      const user = useAuthStore().user, context = useModulesStore().context
      if (state.sessionKey !== moduleSessionIdentity(user)) return emptyBadges()
      return Object.fromEntries(Object.entries(state.rawBadges).map(([group, count]) => {
        const owner = notificationOwners[group]
        const available = !owner || moduleContributionIsAvailable(context, { moduleKey: owner }, user)
        // Le compteur composite n'expose pas un ancien total après une bascule, avant sa réponse fraîche.
        const fresh = owner || state.badgesSignature === contributionContextSignature(context, user)
        return [group, available && fresh ? Number(count) || 0 : 0]
      }))
    },
    total() { return Object.values(this.badges).reduce((sum, count) => sum + count, 0) },
  },
})
