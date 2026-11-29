import { defineStore } from 'pinia'
import api from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useModulesStore } from '@/stores/modules'
import { moduleAvailabilitySignature, moduleSessionIdentity } from '@/module-system/modulePolicy.mjs'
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
      }
      return identity
    },

    // Recharge les compteurs sans laisser une réponse de l'ancienne session les remplacer.
    async fetchBadges({ force = false } = {}) {
      if (!this.ensureSession() || this.loadingBadges) return
      if (!force && this.lastBadgesFetch && Date.now() - this.lastBadgesFetch < BADGES_CACHE_MS) return
      const generation = this.generation
      const signature = contributionContextSignature(useModulesStore().context, useAuthStore().user)
      this.loadingBadges = true
      try {
        const { data } = await api.get('/notifications/badges')
        if (generation !== this.generation) return
        this.rawBadges = { ...emptyBadges(), ...data }
        this.badgesSignature = signature
        this.lastFetch = new Date(); this.lastBadgesFetch = Date.now()
      } catch (error) { if (generation === this.generation) console.error('Erreur badges notifications', error) }
      finally { if (generation === this.generation) this.loadingBadges = false }
    },

    // Les détails bruts restent en mémoire ; leur projection retire immédiatement les contributions OFF.
    async fetchDetails({ force = false } = {}) {
      if (!this.ensureSession() || this.loadingDetails) return
      if (!force && this.lastDetailsFetch && Date.now() - this.lastDetailsFetch < DETAILS_CACHE_MS) return
      const generation = this.generation
      this.loading = true; this.loadingDetails = true
      try {
        const { data } = await api.get('/notifications/details')
        if (generation !== this.generation) return
        this.rawDetails = { ...emptyDetails(), ...data }
        this.lastDetailsFetch = Date.now()
      } catch (error) { if (generation === this.generation) console.error('Erreur détails notifications', error) }
      finally { if (generation === this.generation) { this.loading = false; this.loadingDetails = false } }
    },

    // N'envoie jamais une lecture issue du cache d'un autre compte.
    async markRead(key) {
      if (!key || !this.ensureSession()) return
      const generation = this.generation
      try {
        await api.post('/notifications/read', { key })
        if (generation === this.generation) await Promise.all([this.fetchBadges({ force: true }), this.fetchDetails({ force: true })])
      } catch (error) { if (generation === this.generation) console.error('Erreur lecture notification', error) }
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
