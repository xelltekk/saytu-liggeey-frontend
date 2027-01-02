<template>
  <button v-if="home && brief" class="brief" @click="showBrief">
    <strong>✦ SAYTU AI 4.0</strong>
    <span>{{ displayName }} · {{ brief.items[0]?.urgent ? brief.items[0].title : brief.text }}</span>
    <strong class="ml-auto">Mon briefing →</strong>
  </button>
  <section v-if="home && headline" class="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950" aria-label="Veille SAYTU AI">
    <div class="mr-auto">
      <p class="text-xs font-bold uppercase tracking-wide text-teal-700">Veille automatique · SAYTU AI</p>
      <p role="status" class="font-semibold">{{ headline }}</p>
    </div>
    <button v-for="q in shortcuts" :key="q" class="chip bg-white" :disabled="busy" @click="openWatch(q)">{{ q }}</button>
  </section>
  <Teleport to="body">
    <button class="launcher" aria-label="Ouvrir SAYTU AI" @click="show">✦ <span class="hidden sm:inline">SAYTU AI</span><span v-if="pendingSteps.length"> · {{ pendingSteps.length }} à préparer</span></button>
    <dialog ref="panel" @close="stopVoice" @cancel="stopVoice" aria-labelledby="saytu-title" @click.self="panel.close()">
      <section class="wrap">
        <header class="flex items-center justify-between p-5">
          <div><h2 id="saytu-title" class="text-lg font-bold">✦ SAYTU AI 4.0</h2>
            <p class="text-xs">Discussion de cet onglet · {{ displayName }}</p></div>
          <button aria-label="Fermer" class="p-2 text-xl" @click="panel.close()">×</button>
        </header>
        <div ref="thread" class="min-h-0 flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
          <template v-if="!action">
          <div v-if="!review" class="space-y-2 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-950">
            <button v-if="canPrepare('habits',access)" type="button" class="font-bold underline" :disabled="busy || listening || sending" @click="ask('Commande habituelle')">Habitudes d’achat et commande habituelle</button>
            <p v-if="canPrepare('habits',access)">« Prépare la commande habituelle de Mamadou Diop »</p>
            <p v-if="available.includes('sale') && available.includes('expense')">« Vente en caisse de deux claviers en espèces, ensuite note une dépense de 5 000 francs pour le transport par Orange Money »</p>
            <p class="text-xs">Dictez jusqu’à cinq opérations séparées par « puis ». Chaque formulaire demande sa propre confirmation.</p>
          </div>
          <button type="button" class="chip" v-if="pendingSteps.length" @click="input='';action={kind:'batch'}">Revenir aux opérations à préparer</button>
          <VoiceMemory v-if="!review" :access="access" />
          <div v-if="!history.length && !review" class="card">
            <strong>Bonjour {{ displayName }}</strong>
            <p v-if="available.includes('sale')" class="mt-2 text-xs">« Vente en caisse de deux claviers par Orange Money » ou « Jaay ñaar claviers ci Wave ».</p>
            <p v-if="available.includes('expense')" class="mt-2 text-xs">« Dépense de 5 000 francs pour le transport par Wave ».</p>
            <p v-if="available.includes('payment')" class="mt-2 rounded-lg bg-indigo-50 p-2 text-xs">Paiement reçu · « Enregistre un paiement de cinquante mille francs en espèces pour le client Mamadou Diop ». Choisissez la facture, puis confirmez dans Paiements.</p>
            <p v-if="available.includes('invoice') || available.includes('quote')" class="mt-2 rounded-lg bg-teal-50 p-2 text-xs">SAYTU AI Agent · Dites « Prépare {{ available.includes('invoice')?'une facture':'un devis' }} pour Mamadou Diop avec trois ordinateurs à 250 000 francs chacun et une remise de 5 % ». Vous pourrez corriger la dictée avant de confirmer.</p>
            <p class="mt-1">Essayez « Comment encaisser une facture ? » ou « Quel est mon CA du mois ? ». Utilisez le micro pour dicter ou converser. La discussion est effacée au rechargement ou à la déconnexion.</p>
          </div>
          <div v-if="brief && (!history.length || briefingOpen) && !review" class="card" data-brief>
            <div class="flex items-center justify-between">
              <strong>Mon briefing · {{ brief.time }}</strong>
              <button class="chip" :disabled="loading || busy" @click="refresh">Actualiser</button>
            </div>
            <p class="my-2 text-sm">{{ brief.text }}</p>
            <button v-for="item in brief.items" :key="item.question" class="priority" :disabled="busy" @click="ask(item.question)">
              <span>{{ item.title }}</span><span aria-hidden="true">→</span>
            </button>
            <p v-if="brief.warning" class="mt-2 text-xs text-amber-800">{{ brief.warning }}</p>
            <RouterLink v-if="stats?.next" class="mt-2 block" :to="'/prospection/actions/' + stats.next.id" @click="panel.close()">
              Plus ancien retard · {{ stats.next.objet }} →
            </RouterLink>
          </div>
          <div v-for="(item,i) in history" :key="i" data-answer>
            <div class="question">{{ item.q }}</div>
            <div class="card">
              <p class="mb-1 text-xs font-semibold text-indigo-700">{{ item.source || 'SAYTU LIGGEEY' }}</p>
              <div v-if="item.walk" class="mb-3">
                <div class="flex items-center justify-between text-sm font-semibold text-teal-800">
                  <span>{{ item.walk.label }}</span><span>Lecture guidée</span>
                </div>
                <progress class="w-full h-2 accent-teal-700" :value="item.walk.step+1" :max="item.walk.total" :aria-label="item.walk.label"></progress>
                <p v-if="item.walk.note" class="mt-2 text-xs text-slate-600">{{ item.walk.note }}</p>
              </div>
              <p>{{ item.text }}</p>
              <div v-if="item.walk && !review" class="mt-3">
                <p class="mb-2 text-xs text-slate-600">{{ item.walk.last ? 'Fin du guide. Aucune opération exécutée.' : 'Vous pouvez dire « suivante » ou « répète ». Aucune opération exécutée.' }}</p>
                <div v-if="i===history.length-1" class="flex flex-wrap gap-2">
                  <button type="button" v-for="command in item.walk.controls" :key="command" class="chip" :disabled="busy || conversation || listening || sending" @click="ask(command, false, item.context)">{{ command }}</button>
                </div>
              </div>
              <div v-if="item.passage && !review" class="mt-3 flex flex-wrap gap-2">
                <button v-if="localStep(item.passage, props.access)" type="button" class="chip bg-teal-50" :disabled="busy || conversation || listening || sending" @click="ask('Étape clé',false,item.context)">Étape clé · immédiat</button>
                <button v-if="item.canWalk" type="button" class="chip bg-teal-50" :disabled="busy || conversation || listening || sending" @click="ask('Pas à pas', false, item.context)">Pas à pas</button>
                <button v-for="link in item.related" :key="link.q" class="chip" :disabled="busy || conversation" @click="ask(link.q, false, item.context)">{{ link.label }} →</button>
                <button v-if="citationPrompt(item.passage, props.access)" class="chip" :disabled="busy || conversation || listening || sending" @click="reviewQuestion(citationPrompt(item.passage, props.access), item.passage)">Autre sélection avec l’IA</button>
              </div>
              <button v-if="voice && !review" type="button" class="chip mt-2" :disabled="busy || listening || sending || conversation" @click="read(item)">
                {{ reading === item ? 'Arrêter la lecture' : 'Écouter la réponse' }}
              </button>
              <div v-if="item.projections" class="my-3 space-y-2">
                <div v-for="point in item.projections" :key="point.days" class="rounded-xl px-3 py-2" :class="point.negative ? 'bg-rose-50 text-rose-900' : 'bg-indigo-50 text-indigo-950'">
                  <div class="flex flex-wrap justify-between gap-1"><span>À {{ point.days }} jours</span><strong>{{ point.amount }}</strong></div>
                  <p class="text-xs">Scénarios · {{ point.range }}</p>
                </div>
              </div>
              <p v-if="item.warning" role="status" class="my-2 rounded-lg bg-amber-50 p-2 font-semibold text-amber-900">{{ item.warning }}</p>
              <div v-for="(row,j) in item.rows" :key="j" class="mt-3 border-t pt-2">
                <strong>{{ row.title }}</strong>
                <p class="text-xs text-slate-600">{{ row.detail }}</p>
                <div class="mt-2 flex flex-wrap gap-1">
                  <button v-for="a in row.actions" :key="a.label" type="button" class="chip"
                    :disabled="busy" @click="act(a)">{{ a.label }}</button>
                </div>
              </div>
              <div v-if="item.actions?.length || item.guide" class="mt-3 flex flex-wrap gap-1">
                <button v-for="a in item.actions" :key="a.label" type="button" class="chip" :disabled="busy" @click="act(a)">{{ a.label }} →</button>
                <button v-if="item.guide" class="chip" :disabled="busy" @click="guide(item)">Conseils SAYTU AI</button>
              </div>
              <details v-if="item.explanation" class="mt-3 text-xs text-slate-600">
                <summary class="cursor-pointer font-semibold">Méthode et limites</summary>
                <p class="mt-2">{{ item.explanation }}</p>
              </details>
              <div v-if="!review && !conversation && !listening && !sending && availableTargets.length && learned.canLearn(item.q) && !item.draft" class="mt-3 text-xs">
                <button type="button" class="underline" :disabled="busy || !!input" @click="correcting=item; target=''">Corriger la compréhension</button>
                <button v-if="learned.recall(item.q,props.access)" type="button" class="ml-3 underline" :disabled="busy" @click="learned.forget(item.q); correcting=null">Oublier cette correction</button>
                <div v-if="correcting===item" class="mt-2 space-y-2 rounded-lg bg-teal-50 p-3">
                  <label>Que vouliez-vous consulter ?
                    <select v-model="target" class="mt-1 w-full rounded border p-2">
                      <option value="" disabled>Choisir une rubrique</option>
                      <option v-for="label in availableTargets" :key="label">{{ label }}</option>
                    </select>
                  </label>
                  <p>Cette formulation sera reconnue dans cette discussion. Les chiffres seront recalculés. Effacer la discussion supprime les corrections.</p>
                  <button type="button" class="chip" :disabled="!target || busy || !!input" @click="correct(item)">Mémoriser et recalculer</button>
                  <button type="button" class="chip" @click="correcting=null">Annuler</button>
                </div>
              </div>
              <p v-if="item.plan" class="mt-3 rounded-lg bg-indigo-50 p-3">{{ item.plan }}</p>
            </div>
          </div>
          <form v-if="review" class="card" @submit.prevent="askGemini">
            <label for="general-question" class="font-semibold">{{ selectedPassage ? 'Extrait du guide à transmettre' : 'Question générale à SAYTU AI' }}</label>
            <p class="my-2 text-xs">Seul le texte ci-dessous sera transmis à SAYTU AI sur Hostinger. Si sa réponse est indisponible ou inutilisable, Gemini prendra le relais. Google pourra alors utiliser ce texte pour améliorer ses services. Retirez les noms, coordonnées, chiffres internes et toute information confidentielle. Aucun dossier ni historique ne sera joint.</p>
            <label v-if="!selectedPassage" class="flex items-center gap-2 mb-2 text-xs">
              <input v-model="express" type="checkbox" :disabled="busy || (!express && general.trim().length + expressPrompt.length > 500)">
              Réponse express · une action concrète en une phrase
            </label>
            <p v-if="express && !selectedPassage" class="mb-1 text-sm">{{ expressPrompt }}</p>
            <textarea id="general-question" v-model="general" @input="target=''" :readonly="!!selectedPassage" required minlength="5" :maxlength="express ? 500 - expressPrompt.length : 500" rows="3" class="w-full rounded-lg border p-2" :disabled="busy" />
            <div v-if="!selectedPassage && learned.canLearn(general) && availableTargets.length" class="mt-2">
              <select v-model="target" aria-label="Corriger sans envoyer" class="max-w-full rounded border p-2">
                <option value="">Corriger sans envoyer à l’IA…</option>
                <option v-for="label in availableTargets" :key="label">{{ label }}</option>
              </select>
              <button v-if="target" type="button" class="chip" :disabled="busy" @click="correct({q:general.trim()})">Mémoriser dans cette discussion et recalculer</button>
            </div>
            <div class="mt-2 flex flex-wrap gap-2">
              <button class="chip bg-indigo-50" :disabled="!!target || busy || general.trim().length < 5">Envoyer à SAYTU AI</button>
              <button type="button" class="chip" :disabled="busy" @click="review=false; general=''">Annuler</button>
            </div>
          </form>
          <div v-if="draft && !review" class="card" data-draft>
            <label for="saytu-draft" class="font-semibold">Brouillon à relire</label>
            <textarea id="saytu-draft" v-model="draftText" :disabled="busy" rows="6" maxlength="1500" class="mt-2 w-full rounded-lg border p-2" />
            <fieldset v-if="stats?.gemini" class="my-3 space-y-2 rounded-xl bg-indigo-50 p-3" :disabled="busy">
              <legend class="font-semibold text-indigo-900">Créer une variante avec SAYTU AI</legend>
              <div class="grid grid-cols-2 gap-2">
                <label>Ton
                  <select v-model="tone" class="block w-full rounded-lg border bg-white p-1">
                    <option value="courtois">Courtois</option>
                    <option value="direct">Direct</option>
                    <option value="chaleureux">Chaleureux</option>
                  </select>
                </label>
                <label>Canal
                  <select v-model="channel" class="block w-full rounded-lg border bg-white p-1">
                    <option value="email">E-mail</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </label>
              </div>
              <p class="text-xs">SAYTU AI sur Hostinger, ou Gemini en secours, reçoit uniquement le type de relance, le ton et le canal. Votre texte reste ici. Complétez [référence] avant envoi.</p>
              <button class="chip bg-white" @click="generate">Générer une relance de {{ topic }}</button>
              <div v-if="variant" class="space-y-2 rounded-lg bg-white p-2">
                <strong>{{ variantEngine }} · Brouillon à vérifier</strong>
                <p class="whitespace-pre-line">{{ variant }}</p>
                <button class="chip" @click="adopt">Utiliser cette version</button>
                <button class="chip" @click="variant = ''">Ignorer</button>
              </div>
            </fieldset>
            <p v-if="stats?.writing" class="mb-2 text-xs">Seul le texte de ce champ sera transmis à OpenAI pour reformulation. Retirez les informations confidentielles.</p>
            <div class="flex flex-wrap gap-2">
              <button class="chip" @click="copy">Copier</button>
              <button v-if="stats?.writing" class="chip" :disabled="busy || !draftText.trim()" @click="rewrite">Reformuler avec OpenAI</button>
              <button class="chip" :disabled="busy" @click="draft=false">Fermer</button>
            </div>
          </div>
          </template>
          <section v-else-if="action.kind==='batch'" data-action class="space-y-3 rounded-xl bg-white p-4 text-sm">
            <strong>Opérations à préparer · {{ pendingSteps.length }}</strong>
            <p>Vérifiez chaque demande. Après chaque formulaire, rouvrez SAYTU AI pour la suite. Les demandes restantes sont effacées au rechargement.</p>
            <div v-for="(step,index) in pendingSteps" :key="index" class="space-y-2 border-t pt-2">
              <p>{{ index+1 }}. {{ step.text }}</p>
              <p v-if="['sale','expense','payment'].includes(step.model.kind) && (!step.model.value || !step.model.mode)" class="text-xs font-semibold text-amber-800">À compléter · Vérifiez la quantité ou le montant et le mode de paiement.</p>
              <button type="button" class="mr-3 rounded-lg bg-indigo-700 px-3 py-2 font-bold text-white" :disabled="busy" @click="startStep(index)">Préparer</button>
              <button type="button" :disabled="busy" @click="discardStep(index)">Retirer</button>
            </div>
            <button type="button" class="text-rose-800" @click="pendingSteps=[];cancelEdit()">Abandonner la série</button>
          </section>
          <PurchaseHabits v-else-if="action.kind==='habits'" ref="editor" data-action :initial="action" :access="access" :busy="editorBusy" @apply="applyAction" @cancel="cancelEdit" />
          <AgentRetail v-else-if="['sale','expense'].includes(action.kind)" ref="editor" data-action :initial="action" :access="access" :busy="editorBusy" @apply="applyAction" @cancel="cancelEdit" />
          <AgentPayment v-else-if="action.kind==='payment'" ref="editor" data-action :initial="action" :access="access" :busy="editorBusy" @apply="applyAction" @cancel="cancelEdit" />
          <CommercialAgent ref="editor" v-else-if="action.lines" @edit="input=action.transcript;action=null;notice='Corrigez le texte avant de renvoyer la demande.'" data-action :initial="action" :access="access" :busy="editorBusy" @apply="applyAction" @cancel="cancelEdit" />
          <AssistantAction v-else data-action :initial="action" :access="access" :busy="editorBusy" @apply="applyAction" @cancel="cancelEdit" />
          <p v-if="busy">Recherche en cours…</p>
          <p v-if="notice" role="status">{{ notice }}</p>
        </div>
        <footer v-if="!review && (!action || editing)" class="max-h-[45dvh] space-y-2 overflow-y-auto border-t bg-white p-3">
          <div v-if="editing && !testing" class="rounded-xl bg-teal-50 p-2 text-xs text-teal-950" aria-live="polite">
            <strong v-if="dialogueGuide.question">{{ dialogueGuide.question }}</strong>
            <template v-else-if="voiceRecap">
              <strong>Récapitulatif · {{ voiceRecap.summary }}</strong>
              <p>Micro → Confirmer vocalement. Dites « {{ voiceRecap.phrase }} ». Le formulaire s’ouvrira sans enregistrement. Validation finale manuelle.</p>
            </template>
          </div>
          <p v-if="editing && !consent && !listening" class="mb-2 text-xs text-indigo-800">{{ action.kind==='habits'?'« Client Mamadou Diop » ou « Ligne 1 quantité trois ».':action.kind==='sale'?'« Finalement mets-en trois », « Quantité ñaar » ou « Remplace Wave par Orange Money ».':action.kind==='expense'?'« Motif transport », « Montant à 5 000 » ou « Mode par Orange Money ».':action.kind==='payment'?'Corrigez le client, le montant ou le mode. Ex. « Montant à 20 000 » ou « Mode par Wave ».':'Ex. « Change la quantité à cinq et applique une remise de dix pour cent », « Ligne deux prix à 5 000 » ou « Client Mamadou Diop ».' }}</p>
          <div v-if="!consent && !listening && !sending && !conversation && !editing && analyses.length" class="flex gap-2 overflow-x-auto pb-1">
            <button v-for="q in analyses" :key="q" class="chip shrink-0 bg-teal-50" :disabled="busy" @click="ask(q)">{{ q }}</button>
          </div>
          <div v-if="!consent && !listening && !sending && !conversation && !editing && available.length" class="flex flex-wrap gap-1">
            <button v-for="key in available" :key="key" class="chip bg-indigo-50" :disabled="busy" @click="ask(labels[key])">{{ labels[key] }}</button>
          </div>
          <div v-if="!consent && !listening && !sending && !conversation && !editing" class="flex gap-2 overflow-x-auto pb-1">
            <button v-if="draft" class="chip shrink-0" :disabled="busy" @click="focusSection('[data-draft]')">Mon brouillon</button>
            <button v-for="q in questions" :key="q" class="chip shrink-0" :disabled="busy" @click="ask(q)">{{ q }}</button>
          </div>
          <div v-if="consent" class="rounded-xl bg-indigo-50 p-3 text-xs text-indigo-950">
            <strong>Voix · Français et expressions wolof · 20 secondes</strong>
            <button type="button" class="chip bg-white ml-1" @click="testMicro">Tester mon micro · 3 s sans envoi</button>
            <label class="my-2 flex items-center gap-2"><input type="checkbox" v-model="longPauses">Attendre plus longtemps entre les mots</label>
            <p class="my-2">SAYTU transmet la voix via Infomaniak à votre serveur Hostinger pour transcription. La dictée est modifiable. En conversation, les questions sont traitées automatiquement et les réponses sont lues à haute voix.</p>
            <p v-if="voice" class="mb-2">Dites « étape clé » après une procédure numérotée pour une réponse courte si elle est disponible. Le micro se réactive après chaque réponse, jusqu’à six tours. Dites « stop » pour terminer.</p>
            <p v-else class="mb-2">Une voix française locale est nécessaire pour la conversation.</p>
            <button v-if="editing && voiceRecap && !input.trim()" type="button" class="chip bg-teal-800 text-white" @click="approveByVoice">Confirmer vocalement · ouvrir le formulaire</button>
            <button type="button" class="chip bg-white" @click="dictate(false)">Démarrer la dictée</button>
            <button v-if="!editing && voice && !input.trim()" type="button" class="chip bg-white" @click="dictate(true)">Converser</button>
            <button type="button" class="ml-2 underline" @click="stopVoice">Annuler</button>
          </div>
          <div v-if="listening || hint || conversation || sending" class="flex flex-wrap items-center gap-2 text-xs text-indigo-800" role="status">
            <span>{{ hint }}</span>
            <meter v-if="testing" aria-label="Niveau du micro" min="0" max="100" :value="level"></meter>
            <button v-if="listening && !testing" class="chip" @click="finish">Terminer la phrase</button>
            <button v-if="conversation || sending || listening" class="chip text-rose-800" @click="stopVoice">Arrêter</button>
          </div>
          <form class="flex gap-2" @submit.prevent="!listening && !sending && !conversation && (editing ? correctDraft() : ask(input))">
            <button type="button" class="microphone" :class="{ active: listening }" :disabled="busy || input.length >= 500"
              :aria-label="listening ? 'Annuler la dictée' : editing ? 'Dicter une correction' : 'Dicter une question'" :aria-pressed="listening" @click="microphone">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <rect v-if="listening" x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>
                <g v-else><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></g>
              </svg>
            </button>
            <input v-model="input" :aria-label="editing?'Correction':'Votre question'" @input="hint = ''" :disabled="busy || listening || sending || conversation" maxlength="500"  :placeholder="editing?'Dictez ou tapez une correction':'Posez votre question…'" class="min-w-0 flex-1 rounded-xl border p-3">
            <button class="send" :style="editing ? { width: 'auto', padding: '0 10px', fontSize: '14px' } : null" :disabled="busy || listening || sending || conversation || !input.trim()" :aria-label="editing?'Appliquer la correction':'Poser la question'">{{ editing?'Appliquer':'↑' }}</button>
          </form>
          <button v-if="editing && input" type="button" class="chip" :disabled="listening || sending" @click="input='';notice='';hint=''">Effacer la correction</button>
          <div v-if="!editing" class="flex justify-between gap-2 text-xs text-slate-600">
            <button class="chip" :disabled="busy" @click="reviewQuestion(input)">Question à SAYTU AI</button>
            <button :disabled="busy" class="underline" @click="clear">Effacer la discussion</button>
          </div>
        </footer>
      </section>
    </dialog>
  </Teleport>
</template>

<script setup>
import { requestConfirmation as appConfirm } from '@/composables/useConfirm'
import { sharedReads, knowledge, citationPrompt, citation, localStep } from './assistantKnowledge.mjs'
import { voiceCommand } from './voiceCommands.mjs'
import { useAssistantVoice } from './assistantVoice.mjs'
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { answer } from './saytuAi.mjs'
import PurchaseHabits from './PurchaseHabits.vue'
import { habitIntent,planOperations } from './assistantBatches.mjs'
import VoiceMemory from './VoiceMemory.vue'
import { mixedRequest, guidance, answer as dialogueAnswer, recap, confirmed } from './agentDialogue.mjs'
import AgentRetail from './AgentRetail.vue'
import AgentPayment from './AgentPayment.vue'
import CommercialAgent from './CommercialAgent.vue'
import AssistantAction from './AssistantAction.vue'
import { useAssistantTransfer } from './assistantTransfer'
import { labels, canPrepare, parseAction } from './assistantActions.mjs'
import { watchPrompts, summary } from './assistantWatch.mjs'
import { forecastPrompts } from './assistantForecast.mjs'
import { corrections, targets, followUp } from './assistantMemory.mjs'
import { localAnswer } from './assistantLanguage.mjs'
import { briefing, prompts, respond } from './assistantCopilot.mjs'

const engineLabel = data => data.engine === 'qwen3' ? 'SAYTU AI · Qwen3' : 'Gemini'
const variantEngine = ref('')
const props = defineProps({ home: Boolean, access: { type: Array, required: true }, name: String })
const router = useRouter()
const transfer=useAssistantTransfer()
const action=ref(null)
const pendingSteps=ref([])
function discardStep(index){
  pendingSteps.value.splice(index,1)
  if(!pendingSteps.value.length)cancelEdit()
}
function startStep(index){
  const step=pendingSteps.value[index]
  if(!step||busy.value||!canPrepare(step.model.kind,props.access))return
  pendingSteps.value.splice(index,1)
  prepare(step.text,step.model)
}
const editor=ref(null)
const editing=computed(()=>!!(action.value?.lines || ['habits','payment','sale','expense'].includes(action.value?.kind)))
const editorBusy=computed(()=>busy.value || listening.value || sending.value || consent.value || (editing.value && !!input.value.trim()))
function cancelEdit(){
  stopVoice()
  input.value=notice.value=''
  action.value=pendingSteps.value.length?{kind:'batch'}:null
  if(action.value)focusSection('[data-action]')
}
function correctDraft(){
  if(busy.value || listening.value || sending.value || consent.value || !editing.value)return
  const response=dialogueAnswer(input.value,dialogueGuide.value)
  if(!response || !editor.value?.correct(response)){
    hint.value='Correction non reconnue. Précisez la ligne si nécessaire. Aucun changement.'
    return
  }
  input.value=''
  hint.value='Correction appliquée. Vérifiez la préparation avant de poursuivre.'
  focusSection('[data-action]')
}
const available=computed(()=>Object.keys(labels).filter(kind=>canPrepare(kind,props.access)))
function prepare(text,model=parseAction(text,context.value)) {
  if (!model) return false
  if (!canPrepare(model.kind,props.access)) {
    notice.value='Cette préparation nécessite des droits supplémentaires.'
    scrollDown()
    return true
  }
  if (model.kind==='reminder' && !props.access.includes('devis') && !model.reference) model.topic='paiement'
  if(model.kind==='invoice' || model.kind==='quote'){
    model.transcript=text
    if(!model.lines){
      model.lines=[{product:model.product,quantity:model.quantity}]
      model.discount=0
    }
  }
  action.value=model
  input.value=''
  focusSection('[data-action]')
  return true
}
async function applyAction(kind,payload) {
  if (busy.value || !canPrepare(kind,props.access)) return
  if (kind==='reminder') {
    if (await openDraft(payload.topic,payload.reference)) {
      action.value=null
      focusSection('[data-draft]')
    }
    return
  }
  const target=transfer?.prepare(kind,payload)
  if (!target) return
  busy.value=true
  try {
    const failure=await router.push(target)
    if (failure || router.currentRoute.value.name!==target.name) {
      transfer.cancel()
      notice.value='Ouverture annulée. La préparation reste disponible.'
      return
    }
    action.value=pendingSteps.value.length?{kind:'batch'}:null
    panel.value?.close()
  } catch {
    transfer.cancel()
    notice.value='Formulaire indisponible. Réessayez dans un instant.'
  } finally { busy.value=false }
}
const review = ref(false), general = ref(''), reference = ref('')
const context = ref(null), brief = ref(null), briefingOpen = ref(false)
const get = sharedReads(async (url,params) => (await api.get(url,{params})).data)
const monitoring = computed(()=>watchPrompts(props.access))
const shortcuts = computed(()=>monitoring.value.filter(q=>q==='Mes alertes'||q.startsWith('Rapport')))
const analyses = computed(()=>[...forecastPrompts(props.access), ...monitoring.value])
const headline = ref('')
watch(()=>props.home, (home,_,cleanup)=>{
  if (!home || !monitoring.value.length) return
  let active=true, pending=false
  async function update() {
    if (pending || document.hidden) return
    pending=true
    try {
      const data=await get('/dashboard',{veille:'alertes'})
      if (active) headline.value=data?.date ? summary(data,props.access) : ''
    } catch {
      if (active) headline.value='Veille indisponible · Réessayez depuis Mes alertes'
    } finally { pending=false }
  }
  const timer=setInterval(update, 15*60*1000)
  document.addEventListener('visibilitychange',update)
  cleanup(()=>{
    active=false
    headline.value=''
    clearInterval(timer)
    document.removeEventListener('visibilitychange',update)
  })
  update()
}, {immediate:true})
function openWatch(q) {
  show()
  if (!action.value && !review.value) ask(q)
}
const questions = computed(() => prompts(props.access,context.value))
const displayName = computed(() => props.name?.trim().split(' ')[0] || '')
const panel = ref(), thread = ref(), stats = ref(null), history = ref([])
const draft = ref(false), draftText = ref(''), input = ref(''), notice = ref('')
const tone = ref('courtois'), channel = ref('email'), topic = ref('devis'), variant = ref('')
watch([tone, channel], () => { variant.value = '' })
const busy = ref(false), loading = ref(false)
const endpoint = '/prospection/assistant'
async function refresh() {
  if (loading.value) return
  loading.value = true
  try {
    brief.value = await briefing(props.access,get)
    stats.value = brief.value.stats
  } catch { stats.value = brief.value = null }
  finally { loading.value = false }
}
watch(() => props.home, home => { if (home) refresh() }, { immediate: true })
function showBrief() {
  show()
  briefingOpen.value = true
  focusSection('[data-brief]')
}
function show() {
  briefingOpen.value = false
  panel.value.showModal()
  refresh()
  if(action.value)focusSection('[data-action]')
  else scrollDown()
}
const { testMicro, testing, level, confirmVoice, longPauses, consent, listening, hint, reading, voice, microphone, dictate, read, stopVoice, conversation, sending, finish } = useAssistantVoice(input, busy, action, review, props, ask, history)
const dialogue=computed(()=>editor.value?.dialogue?.())
const dialogueGuide=computed(()=>dialogue.value?guidance(dialogue.value):{})
const voiceRecap=computed(()=>recap(dialogue.value?.kind,dialogue.value?.draft))
function approveByVoice(){
  const snapshot=voiceRecap.value, current=action.value, started=Date.now()
  if(!snapshot || input.value.trim())return
  confirmVoice(words=>{
    if(current!==action.value || busy.value || input.value.trim() || Date.now()-started>45000 ||
      !confirmed(words,snapshot,voiceRecap.value)){
      hint.value='Confirmation non reconnue ou préparation modifiée. Aucune opération lancée.'
      return
    }
    applyAction(dialogue.value.kind,dialogue.value.draft)
  })
}

function clear() {
  pendingSteps.value=[]
  stopVoice()
  action.value = null
  context.value = null
  learned.clear()
  correcting.value = null
  target.value = ''
  history.value = []
  selectedPassage.value = ''
  general.value = reference.value = input.value = notice.value = draftText.value = variant.value = ''
  draft.value = review.value = false
}
async function scrollDown() {
  await nextTick()
  if (thread.value) thread.value.scrollTop = thread.value.scrollHeight
}
async function focusSection(selector) {
  await nextTick()
  const items = thread.value?.querySelectorAll(selector)
  items?.[items.length - 1]?.scrollIntoView({ block: 'start' })
}
function append(entry) {
  context.value = entry.context || null
  briefingOpen.value = false
  history.value = [...history.value.slice(-19), entry]
  focusSection(entry.draft ? '[data-draft]' : '[data-answer]')
}
async function openDraft(kind, number = '') {
  const precedent = draftText.value
  if (draft.value && draftText.value && !await appConfirm('Remplacer le brouillon en cours ?')) return false
  if (precedent !== draftText.value) return false
  topic.value = kind
  reference.value = number
  variant.value = ''
  draftText.value = answer('Préparer une relance de ' + kind, {}).draft.replace('[référence]', () => number || '[référence]')
  draft.value = true
  focusSection('[data-draft]')
  return true
}
async function act(action) {
  if (action.to) {
    panel.value.close()
    router.push(action.to)
  } else if (action.kind) await openDraft(action.kind, action.reference)
}
const learned = corrections(ref(new Map()).value)
const availableTargets = computed(()=>targets(props.access))
const correcting = ref(null), target = ref('')
function correct(item) {
  if (busy.value || !learned.remember(item.q,target.value,props.access)) return
  correcting.value=null
  target.value=""
  review.value=false
  general.value=selectedPassage.value=''
  ask(item.q)
}
const selectedPassage = ref('')
const express = ref(false)
const expressPrompt = 'En une phrase de vingt-cinq mots maximum, donne une action concrète. '
function reviewQuestion(text, passage='') {
  target.value=''
  selectedPassage.value = passage
  general.value = text
  express.value = !passage && text.length + expressPrompt.length <= 500 &&
    /^(comment|que faire|quel conseil)\b/i.test(text) && !/\b(et|ou|plusieurs|liste|étapes|détail|compare|analyse|plan|stratégie)\b|[,;]/i.test(text)
  input.value = notice.value = ''
  review.value = true
  scrollDown()
}
function failure(e) {
  const status = e.response?.status
  if (status === 403 || status === 401) {
    clear()
    stats.value = brief.value = null
    notice.value = 'Accès indisponible. Vérifiez vos droits.'
  } else if (status === 422) notice.value = 'Vérifiez le texte et retirez les coordonnées, liens et numéros.'
  else if (status === 429) notice.value = 'Limite atteinte. Les questions locales restent disponibles.'
  else notice.value = 'Service indisponible. Réessayez dans un instant.'
}
async function ask(q, spoken=false, previous=context.value) {
  if (!q.trim() || busy.value || review.value) return
  if (!spoken) stopVoice()
  busy.value = true
  notice.value = ''
  try {
    correcting.value=null
    const requestText=mixedRequest(q)
    const batch=planOperations(requestText,props.access)
    if(batch){
      if(batch.error || pendingSteps.value.length){
        notice.value=batch.error||'Terminez la série en cours.'
        scrollDown()
        return
      }
      pendingSteps.value=batch.steps
      input.value=''
      action.value={kind:'batch'}
      focusSection('[data-action]')
      return
    }
    const habit=habitIntent(q)
    if(habit){prepare(q,habit);return}
    const request=parseAction(requestText,context.value)
    if((request?.kind==='invoice' || request?.kind==='quote' || ['payment','sale','expense'].includes(request?.kind)) && prepare(q,request))return
    const correction = learned.recall(q,props.access)
    const filter = correction || followUp(q,history.value)
    if (filter) {
      const answer = await respond(filter,props.access,get,null)
      append({q,...answer,source:(correction ? 'Votre correction' : 'Suivi')+' · '+filter})
      input.value=''
      return
    }
    const command = voiceCommand(q, props.access)
    if (command) {
      append({ q, ...command })
      input.value=''
      return
    }
    const help = await localAnswer(q, props.access, get) || knowledge(q, props.access, previous)
    if (help) {
      append({ q, ...help })
      input.value = ''
      return
    }
    if (prepare(q.trim())) return
    const result = await respond(q.trim(), props.access, get, context.value)
    if (result.brief) {
      brief.value = result.brief
      stats.value = result.brief.stats
      delete result.brief
    }
    if (result.review) return reviewQuestion(q)
    if (result.draft && !await openDraft(result.topic,result.reference)) return
    append({ q, ...result, text:result.text || 'Brouillon prêt à personnaliser.' })
    input.value = ''
  } catch (e) { failure(e); scrollDown() }
  finally { busy.value = false }
}
async function askGemini() {
  if (target.value || !review.value || busy.value || general.value.trim().length < 5) return
  busy.value = true
  notice.value = ''
  try {
    const question = general.value.trim()
    const prompt = express.value && !selectedPassage.value ? expressPrompt + question : question
    if (prompt.length > 500) { notice.value = 'Raccourcissez la question ou désactivez la réponse express.'; return }
    const { data } = await api.post('/saytu-ai/question', { module:props.access[0]==='cashForecast'?'dashboard':props.access[0], question:prompt, consent:true, engine:'saytu3' })
    const id = selectedPassage.value
    if (id) {
      const line = citation(id, data.text, props.access)
      const fallback = localStep(id, props.access)
      append({ q:'Étape du guide', text:line || fallback || 'Aucune citation vérifiable. Suivez la procédure complète ci-dessus.',
        source:line ? engineLabel(data)+' · Guide SAYTU' : 'Guide SAYTU · Sélection locale', context:{kind:'knowledge',id} })
    } else append({ q:question, text:data.text, source:engineLabel(data)+' · Conseil général à vérifier' })
    selectedPassage.value = ''
    general.value = ''
    review.value = false
  } catch (e) { failure(e); scrollDown() }
  finally { busy.value = false }
}
async function guide(item) {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  try {
    const [module, scenario] = item.guide
    const { data } = await api.post('/saytu-ai/conseil', { module, scenario, engine:'saytu3' })
    item.plan = engineLabel(data)+' · Conseils sur ce thème\n' + data.text
  } catch (e) { failure(e); scrollDown() }
  finally { busy.value = false }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(draftText.value)
    notice.value = 'Brouillon copié.'
  } catch { notice.value = 'Sélectionnez le texte pour le copier manuellement.' }
  scrollDown()
}
function adopt() {
  history.value = [...history.value.slice(-19), { q: 'Brouillon précédent', text: draftText.value }]
  draftText.value = variant.value
  variant.value = notice.value = ''
}
async function generate() {
  if (!stats.value?.gemini || busy.value) return
  busy.value = true
  notice.value = ''
  try {
    const { data } = await api.post(endpoint + '/gemini', {
      engine: 'saytu3', topic: topic.value, tone: tone.value, channel: channel.value,
    })
    variantEngine.value = engineLabel(data)
    variant.value = data.text.replaceAll('[référence]', () => reference.value || '[référence]')
  } catch (error) {
    notice.value = error.response?.status === 429
      ? 'Limite de rédaction atteinte. Vous pouvez utiliser votre brouillon local.'
      : 'Le service de rédaction est indisponible. Votre brouillon reste disponible.'
  } finally {
    busy.value = false
    scrollDown()
  }
}
async function rewrite() {
  busy.value = true
  notice.value = ''
  try {
    // Le texte libre est transmis uniquement après relecture et accord sur le prestataire.
    const texte = draftText.value
    const contexte = router.currentRoute.value.fullPath
    if (!await appConfirm('Envoyer ce brouillon à OpenAI pour reformulation ? Retirez les noms, coordonnées, références et montants confidentiels avant de confirmer.')) return
    if (!texte.trim() || contexte !== router.currentRoute.value.fullPath || texte !== draftText.value) return
    const { data } = await api.post(endpoint + '/reformuler', { text: texte, consent: true })
    if (contexte !== router.currentRoute.value.fullPath || texte !== draftText.value) return
    history.value.push({ q: 'Version originale', text: draftText.value })
    draftText.value = data.text
  } catch (e) {
    notice.value = e.response?.status === 429 ? 'Limite de reformulation atteinte.' : 'Reformulation indisponible. Votre texte est conservé.'
  } finally {
    busy.value = false
    scrollDown()
  }
}
</script>

<style scoped>
.microphone{display:grid;place-items:center;flex:0 0 44px;border-radius:12px;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe}
.microphone.active{background:#be123c;color:white;border-color:#be123c}
.brief,.launcher,header,.send{background:linear-gradient(110deg,#243b91,#6638bf);color:white}
.brief,.launcher{display:flex;align-items:center;gap:.65rem;border-radius:1rem;font-size:.875rem;padding:.85rem 1.1rem}
.brief{width:100%;flex-wrap:wrap;margin-bottom:1rem;gap:1rem}
.priority{display:flex;justify-content:space-between;gap:.5rem;width:100%;text-align:left;padding:.6rem .7rem;margin-top:.4rem;border-radius:.7rem;background:#f1f5ff;color:#35368a;font-weight:600;font-size:13px}
.priority:hover{background:#e6eaff}
.launcher{position:fixed;right:1.25rem;bottom:calc(1.25rem + env(safe-area-inset-bottom));z-index:35;box-shadow:0 6px 22px #38248040;font-weight:700;border-radius:2rem}
dialog{margin:0 0 0 auto;width:min(100%,470px);max-width:100%;height:100dvh;max-height:100dvh;padding:0;color:#172554;background:#f4f6fc;font-size:14px}
dialog::backdrop{background:#10163455}
.wrap{display:flex;flex-direction:column;height:100%}
.card,.question{padding:1rem;border-radius:1rem;white-space:pre-line;overflow-wrap:anywhere;background:white;line-height:1.6}
.question{background:#e5e6ff;margin:0 0 .6rem 2rem}
.chip,a{color:#4537a5;font-weight:600}
a{text-decoration:underline}
.chip{border:1px solid #d4d4fa;border-radius:1rem;padding:.35rem .7rem;font-size:12px}
.chip:hover{background:#eeedff}
.send{border-radius:.9rem;width:44px;font-size:20px}
button:disabled{opacity:.55}
@media print{.brief,.launcher,dialog{display:none}}
</style>
