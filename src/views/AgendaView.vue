<template>
  <div class="space-y-4">
    <div v-if="error" class="pilotage-alert rounded-2xl border p-4 text-sm font-medium">
      {{ error }}
    </div>

    <section class="pilotage-panel rounded-3xl border p-4 shadow-sm sm:p-5">
      <div class="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div class="flex items-start gap-3">
          <span class="inline-flex h-11 w-11 items-center justify-center rounded-2xl" style="background: color-mix(in srgb, var(--saytu-primary) 12%, var(--saytu-surface)); color: var(--saytu-primary);">
            <CalendarDays class="h-5 w-5" />
          </span>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="pilotage-title text-lg font-black">Agenda</h1>
              <span class="pilotage-chip rounded-full px-3 py-1 text-xs font-bold">
                {{ agenda.total || 0 }} événement(s)
              </span>
            </div>
            <p class="pilotage-muted mt-1 text-sm">
              Rendez-vous, documents et dépenses récurrentes à suivre sur le mois.
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button v-if="canManageExpenses" type="button" class="agenda-primary-button" @click="router.push('/agenda/depenses')">Dépenses récurrentes</button>
          <button type="button" class="agenda-primary-button" :disabled="loading" @click="openRdvPage()">
            <Plus class="h-4 w-4" />
            Rendez-vous
          </button>
          <button type="button" class="agenda-nav-button" :disabled="loading" @click="changeAgendaMonth(-1)">
            <ChevronLeft class="h-4 w-4" />
          </button>
          <div class="agenda-month-label min-w-44 rounded-2xl px-4 py-2 text-center text-sm font-black">
            {{ agendaMonthLabel }}
          </div>
          <button type="button" class="agenda-nav-button" :disabled="loading" @click="changeAgendaMonth(1)">
            <ChevronRight class="h-4 w-4" />
          </button>
          <button type="button" class="agenda-today-button" :disabled="loading" @click="resetAgendaMonth">
            Aujourd’hui
          </button>
        </div>
      </div>

      <div class="mt-4 hidden grid-cols-7 gap-2 text-center text-xs font-black uppercase tracking-wide text-[color:var(--saytu-topbar-subtitle)] md:grid">
        <div v-for="day in weekDays" :key="day" class="rounded-xl py-2" style="background: color-mix(in srgb, var(--saytu-primary) 5%, var(--saytu-surface));">
          {{ day }}
        </div>
      </div>

      <div class="mt-2 grid gap-2 md:grid-cols-7">
        <article
          v-for="day in agendaDays"
          :key="day.key"
          class="agenda-day min-h-32 rounded-2xl border p-2"
          :class="{ 'agenda-day-outside': !day.inMonth, 'agenda-day-today': day.isToday }"
        >
          <div class="mb-2 flex items-center justify-between gap-2">
            <span class="text-xs font-black" :class="day.isToday ? 'agenda-today-number' : 'pilotage-title'">
              {{ day.dayNumber }}
            </span>
            <div class="flex items-center gap-1">
              <span v-if="day.events.length" class="rounded-full px-2 py-0.5 text-[10px] font-black" style="background: color-mix(in srgb, var(--saytu-primary) 10%, var(--saytu-surface)); color: var(--saytu-primary);">
                {{ day.events.length }}
              </span>
              <button type="button" class="agenda-day-add" title="Ajouter un rendez-vous" @click="openRdvPage(day)">
                +
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <button
              v-for="event in day.events.slice(0, 3)"
              :key="event.id"
              type="button"
              class="agenda-event w-full rounded-xl border px-2 py-1.5 text-left text-xs shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              :style="agendaEventStyle(event)"
              @click="handleEventClick(event)"
            >
              <span class="block truncate font-black">
                <span v-if="event.time" class="mr-1 opacity-75">{{ event.time }}</span>{{ event.title }}
              </span>
              <span class="mt-0.5 block truncate opacity-80">{{ event.subtitle }}</span>
              <span v-if="Number(event.amount) > 0" class="mt-1 block font-bold">{{ formatAmount(event.amount) }}</span>
            </button>
            <div v-if="day.events.length > 3" class="rounded-xl border px-2 py-1 text-center text-[11px] font-bold" style="border-color: color-mix(in srgb, var(--saytu-primary) 18%, var(--saytu-border)); color: var(--saytu-primary);">
              + {{ day.events.length - 3 }} autre(s)
            </div>
          </div>
        </article>
      </div>

      <div class="mt-4 flex flex-wrap gap-2 text-xs">
        <span v-for="type in agendaTypes" :key="type.key" class="agenda-legend rounded-full border px-3 py-1 font-bold" :style="agendaTypeStyle(type.key)">
          {{ type.label }}
        </span>
      </div>
    </section>

  </div>
</template>

<script setup>
import { useAuthStore } from '@/stores/auth'
import { useModulesStore } from '@/stores/modules'
import { moduleSessionIdentity } from '@/module-system/modulePolicy.mjs'
import { contributionContextSignature } from '@/module-system/moduleContributions.mjs'
import { agendaReadRequest, agendaEventIsAvailable } from '@/module-system/agendaContributions.mjs'
import { usePageReactivation } from '@/composables/usePageReactivation'
import { computed, onMounted, onActivated, onDeactivated, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-vue-next'
import api from '@/services/api'
import { formatMoney } from '@/composables/useCurrency'

const auth = useAuthStore()
const modules = useModulesStore()
let activePage = true, loadSequence = 0
onActivated(() => { activePage = true })
onDeactivated(() => { activePage = false; loadSequence++ })
onBeforeUnmount(() => { activePage = false; loadSequence++ })
const canManageExpenses = computed(() => ['admin','gerant','comptable'].includes(auth.user?.role))
const router = useRouter()
const data = ref(null)
const loading = ref(false)
const error = ref('')
const agendaMonth = ref(monthKey(new Date()))

const weekDays = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
const allAgendaTypes = [
  { key: 'rendez_vous', label: 'Rendez-vous' },
  { key: 'facture', label: 'Factures' },
  { key: 'depense_recurrente', label: 'Dépenses récurrentes' },
  { key: 'devis', label: 'Devis' },
  { key: 'achat', label: 'Achats' },
  { key: 'fournisseur', label: 'Fournisseurs' },
  { key: 'leasing', label: 'Leasing' },
  { key: 'intervention', label: 'Interventions' },
  { key: 'caisse', label: 'Caisse' },
]

const eventAvailable = event => agendaEventIsAvailable(modules.context, event, auth.user, event.route ? router.resolve(event.route).path : undefined)
const agendaTypes = computed(() => allAgendaTypes.filter(type => eventAvailable(type)))
const agenda = computed(() => {
  const source = data.value?.agenda || { month: agendaMonth.value, label: '', total: 0, events: [] }
  const events = (source.events || []).filter(eventAvailable)
  return { ...source, events, total: events.length }
})
const agendaMonthLabel = computed(() => {
  const date = dateFromMonth(agenda.value.month || agendaMonth.value)
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date)
})
const agendaEventsByDate = computed(() => {
  return (agenda.value.events || []).reduce((groups, event) => {
    if (!event.date) return groups
    if (!groups[event.date]) groups[event.date] = []
    groups[event.date].push(event)
    return groups
  }, {})
})

const agendaDays = computed(() => {
  const monthDate = dateFromMonth(agenda.value.month || agendaMonth.value)
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const start = new Date(first)
  const mondayIndex = (first.getDay() + 6) % 7
  start.setDate(first.getDate() - mondayIndex)

  const days = []
  for (let i = 0; i < 42; i += 1) {
    const current = new Date(start)
    current.setDate(start.getDate() + i)
    const key = dateKey(current)
    days.push({
      key,
      dayNumber: current.getDate().toString().padStart(2, '0'),
      inMonth: current.getMonth() === monthDate.getMonth(),
      isToday: key === dateKey(new Date()),
      events: agendaEventsByDate.value[key] || [],
    })
  }

  return days
})

async function loadAgenda() {
  const current = ++loadSequence
  loading.value = true
  error.value = ''
  try {
    const request = agendaReadRequest(modules.context, agendaMonth.value)
    const response = await api.get(request.url, { params: request.params })
    if (current === loadSequence) data.value = response.data
  } catch (e) {
    if (current === loadSequence) error.value = e.response?.data?.message || 'Chargement de l’agenda impossible pour le moment.'
  } finally {
    if (current === loadSequence) loading.value = false
  }
}

function changeAgendaMonth(delta) {
  const date = dateFromMonth(agendaMonth.value)
  date.setMonth(date.getMonth() + delta)
  agendaMonth.value = monthKey(date)
  loadAgenda()
}

function resetAgendaMonth() {
  agendaMonth.value = monthKey(new Date())
  loadAgenda()
}

function openRdvPage(day = null) {
  router.push({ name: 'agenda-rdv-create', query: day?.key ? { date: day.key } : {} })
}

function handleEventClick(event) {
  if (!eventAvailable(event)) return
  sessionStorage.setItem(`saytu_agenda_event:${moduleSessionIdentity(auth.user)}`, JSON.stringify(event))
  router.push({
    name: 'agenda-event-detail',
    params: { id: String(event.id) },
    query: { month: agenda.value.month || agendaMonth.value },
  })
}

function formatAmount(value) {
  return formatMoney(value || 0)
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateFromMonth(value) {
  const [year, month] = String(value || '').split('-').map(Number)
  if (!year || !month) return new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  return new Date(year, month - 1, 1)
}

function agendaAccent(type, priority = 'info') {
  if (priority === 'critical') return 'var(--saytu-primary-hover)'
  return {
    rendez_vous: 'var(--saytu-primary)',
    depense_recurrente: '#b45309',
    facture: 'var(--saytu-primary)',
    devis: 'var(--saytu-brand-to)',
    achat: 'var(--saytu-focus)',
    fournisseur: 'var(--saytu-primary-hover)',
    leasing: 'var(--saytu-brand-to)',
    intervention: 'var(--saytu-focus)',
    caisse: 'var(--saytu-primary)',
  }[type] || 'var(--saytu-primary)'
}

function agendaEventStyle(event) {
  const accent = agendaAccent(event.type, event.priority)
  return {
    color: 'var(--saytu-topbar-title)',
    borderColor: `color-mix(in srgb, ${accent} 32%, var(--saytu-border))`,
    background: `linear-gradient(90deg, color-mix(in srgb, ${accent} 16%, var(--saytu-surface)), var(--saytu-surface))`,
    borderLeftColor: accent,
    borderLeftWidth: '4px',
  }
}

function agendaTypeStyle(type) {
  const accent = agendaAccent(type)
  return {
    color: accent,
    borderColor: `color-mix(in srgb, ${accent} 28%, var(--saytu-border))`,
    background: `color-mix(in srgb, ${accent} 10%, var(--saytu-surface))`,
  }
}

// Recharge seulement le calendrier visible lors d'une bascule de ses sources.
watch([() => moduleSessionIdentity(auth.user), () => contributionContextSignature(modules.context, auth.user)], () => { if (activePage) void loadAgenda() })
onMounted(loadAgenda)

usePageReactivation(loadAgenda)
</script>

<style scoped>
.pilotage-panel {
  border-color: var(--saytu-border);
  background: color-mix(in srgb, var(--saytu-surface) 94%, var(--saytu-primary) 6%);
  color: var(--saytu-shell-text);
}

.pilotage-title {
  color: var(--saytu-topbar-title);
}

.pilotage-muted {
  color: var(--saytu-topbar-subtitle);
}

.pilotage-chip {
  background: color-mix(in srgb, var(--saytu-primary) 9%, var(--saytu-surface));
  color: var(--saytu-primary);
}

.pilotage-alert {
  border-color: color-mix(in srgb, var(--saytu-primary-hover) 28%, var(--saytu-border));
  background: color-mix(in srgb, var(--saytu-primary-hover) 10%, var(--saytu-surface));
  color: var(--saytu-primary-hover);
}

.agenda-nav-button,
.agenda-primary-button,
.agenda-today-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.5rem;
  border-radius: 1rem;
  border: 1px solid color-mix(in srgb, var(--saytu-primary) 24%, var(--saytu-border));
  background: color-mix(in srgb, var(--saytu-primary) 7%, var(--saytu-surface));
  color: var(--saytu-primary);
  font-size: 0.8rem;
  font-weight: 900;
  padding: 0 0.85rem;
  transition: 160ms ease;
}

.agenda-primary-button {
  gap: 0.45rem;
  background: linear-gradient(135deg, var(--saytu-primary), var(--saytu-brand-to));
  border-color: color-mix(in srgb, var(--saytu-primary) 40%, var(--saytu-border));
  color: white;
  box-shadow: 0 12px 25px color-mix(in srgb, var(--saytu-primary) 18%, transparent);
}

.agenda-nav-button {
  width: 2.5rem;
  padding: 0;
}

.agenda-primary-button:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.04);
}

.agenda-nav-button:hover:not(:disabled),
.agenda-today-button:hover:not(:disabled) {
  background: color-mix(in srgb, var(--saytu-primary) 14%, var(--saytu-surface));
  transform: translateY(-1px);
}

.agenda-nav-button:disabled,
.agenda-primary-button:disabled,
.agenda-today-button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.agenda-month-label {
  background: color-mix(in srgb, var(--saytu-primary) 8%, var(--saytu-surface));
  color: var(--saytu-topbar-title);
}

.agenda-day {
  border-color: color-mix(in srgb, var(--saytu-primary) 14%, var(--saytu-border));
  background: color-mix(in srgb, var(--saytu-surface) 96%, var(--saytu-primary) 4%);
}

.agenda-day-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.35rem;
  height: 1.35rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--saytu-primary) 22%, var(--saytu-border));
  background: color-mix(in srgb, var(--saytu-primary) 7%, var(--saytu-surface));
  color: var(--saytu-primary);
  font-size: 0.85rem;
  font-weight: 900;
  line-height: 1;
  transition: 160ms ease;
}

.agenda-day-add:hover {
  background: color-mix(in srgb, var(--saytu-primary) 15%, var(--saytu-surface));
  transform: translateY(-1px);
}

.agenda-day-outside {
  opacity: 0.55;
  background: color-mix(in srgb, var(--saytu-surface) 88%, var(--saytu-border) 12%);
}

.agenda-day-today {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--saytu-primary) 42%, transparent);
  background: color-mix(in srgb, var(--saytu-primary) 9%, var(--saytu-surface));
}

.agenda-today-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 999px;
  background: var(--saytu-primary);
  color: white;
}

.agenda-event {
  border-color: var(--saytu-border);
}
</style>
