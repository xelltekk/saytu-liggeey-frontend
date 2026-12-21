<template>
  <section v-if="current" class="insight" aria-label="Conseils SAYTU AI">
    <div class="flex flex-wrap items-center gap-2">
      <strong class="mr-1 text-sm text-indigo-900">✦ SAYTU AI</strong>
      <button v-for="(item, index) in items" :key="item.scenario" type="button"
        class="topic" :aria-pressed="active === index" @click="active = index">{{ item.label }}</button>
    </div>
    <p class="my-2 text-sm leading-6 text-slate-800">{{ current.detail }}</p>
    <div class="flex flex-wrap items-center gap-3">
      <button type="button" class="generate" :disabled="busy" @click="generate">
        {{ busy ? 'Préparation…' : plan ? 'Autre plan avec SAYTU AI' : 'Proposer un plan avec SAYTU AI' }}
      </button>
      <button v-if="current.action" type="button" class="text-sm font-semibold text-indigo-800 underline"
        @click="$emit('open', current.target)">{{ current.action }} →</button>
    </div>
    <p class="mt-2 text-xs text-slate-600">{{ scope }} · Seul le thème est transmis à SAYTU AI sur Hostinger, avec Gemini en secours.</p>
    <div aria-live="polite">
      <p v-if="error" class="mt-2 text-sm text-amber-900">{{ error }}</p>
      <div v-if="plan" class="mt-3 rounded-xl border border-indigo-100 bg-white p-3">
        <strong class="text-sm text-indigo-900">Pistes à vérifier · {{ engine }}</strong>
        <p class="mt-1 whitespace-pre-line text-sm leading-6 text-slate-800">{{ plan }}</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import api from '@/services/api'
const props = defineProps({ module: String, items: Array, scope: String })
defineEmits(['open'])
const engine = ref('')
const active = ref(0), busy = ref(false), plan = ref(''), error = ref('')
const current = computed(() => props.items[active.value])
let request = 0
watch(() => props.items.map(i => i.scenario).join('|'), () => { active.value = 0 })
watch(() => current.value?.scenario, () => {
  request++
  busy.value = false
  plan.value = error.value = ''
})
async function generate() {
  if (busy.value || !current.value) return
  const token = ++request
  busy.value = true
  error.value = ''
  try {
    const { data } = await api.post('/saytu-ai/conseil', { engine: 'saytu3', module: props.module, scenario: current.value.scenario })
    if (token === request) {
      engine.value = data.engine === 'qwen3' ? 'SAYTU AI · Qwen3' : 'Gemini'
      plan.value = data.text
    }
  } catch (e) {
    if (token !== request) return
    error.value = e.response?.status === 429 ? 'Limite de génération atteinte. Réessayez plus tard.'
      : e.response?.status === 403 ? 'Votre accès à ce module a changé.'
      : 'Le service de conseil est indisponible. Les indicateurs restent consultables.'
  } finally {
    if (token === request) busy.value = false
  }
}
</script>

<style scoped>
.insight{border:1px solid #d9ddfb;border-radius:15px;padding:16px;background:linear-gradient(115deg,#f2f4ff,#fcfbff);overflow-wrap:anywhere}
.topic,.generate{font-weight:600;font-size:13px;line-height:1.4;padding:7px 12px;border-radius:10px}
.topic{background:white;color:#424c6e;border:1px solid #dde2ed}
.topic[aria-pressed=true]{color:#3730a3;background:#e0e7ff;border-color:#a5b4fc}
.generate{color:white;background:#4338ca}
.generate:hover{background:#3730a3}
.generate:disabled{opacity:.65}
@media print{.insight{display:none}}
</style>
