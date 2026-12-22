import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

export function useAssistantVoice(input, busy, action, review) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
  const synth = window.speechSynthesis
  const listening = ref(false), consent = ref(false), hint = ref('')
  const reading = shallowRef(null), voice = shallowRef(null)
  let session, utterance, timer
  function voices() {
    voice.value = synth?.getVoices().find(v => v.localService && /^fr(-|_|$)/i.test(v.lang))
  }
  function stopReading() {
    if (!utterance) return
    utterance = null
    reading.value = null
    synth.cancel()
  }
  function stopVoice() {
    clearTimeout(timer)
    const previous = session
    session = null
    listening.value = consent.value = false
    hint.value = ''
    previous?.abort()
    stopReading()
  }
  function microphone() {
    if (listening.value || consent.value) return stopVoice()
    stopVoice()
    if (!Recognition) {
      hint.value = 'Dictée indisponible ici. Utilisez le micro du clavier ou saisissez votre demande.'
      return
    }
    consent.value = true
  }
  function dictate() {
    if (!consent.value || busy.value || action.value || review.value) return
    stopVoice()
    const before = input.value.trimEnd()
    try {
      const rec = new Recognition()
      session = rec
      rec.lang = 'fr-FR'
      rec.continuous = false
      rec.interimResults = false
      const finish = message => {
        if (session !== rec) return
        stopVoice()
        hint.value = message
      }
      rec.onresult = event => {
        if (session !== rec) return
        const words = event.results[event.resultIndex ?? 0]?.[0]?.transcript?.trim()
        if (!words) return finish('Aucune parole reconnue. Réessayez.')
        const text = [before, words].filter(Boolean).join(' ')
        if (text.length > 500) return finish('Dictée trop longue. Réessayez avec une phrase plus courte.')
        input.value = text
        finish('Vérifiez le texte, puis appuyez sur la flèche.')
      }
      rec.onerror = e => finish({
        'not-allowed': 'Accès au micro refusé. Vérifiez les autorisations du navigateur.',
        'service-not-allowed': 'Dictée désactivée dans ce navigateur.',
        'audio-capture': 'Microphone indisponible.',
        network: 'Service de dictée inaccessible. Vous pouvez écrire votre demande.',
      }[e.error] || 'Aucune parole reconnue. Réessayez.')
      rec.onend = () => finish('Aucune parole reconnue. Réessayez.')
      listening.value = true
      timer = setTimeout(() => finish('Écoute terminée. Réessayez.'), 30000)
      rec.start()
    } catch {
      stopVoice()
      hint.value = 'Impossible de démarrer la dictée. Vérifiez le micro.'
    }
  }
  function read(item) {
    const same = reading.value === item
    stopVoice()
    if (same || !voice.value) return
    const text = [item.text, ...(item.projections || []).map(p => 'À '+p.days+' jours, '+p.amount),
      item.warning, item.plan].filter(Boolean).join('. ')
    const speech = new SpeechSynthesisUtterance(text.replace(/FCFA/g, 'francs CFA'))
    speech.voice = voice.value
    speech.lang = voice.value.lang
    reading.value = item
    utterance = speech
    speech.onend = speech.onerror = event => {
      if (utterance !== speech) return
      utterance = null
      reading.value = null
      if (event.type === 'error') hint.value = 'Lecture indisponible sur cet appareil.'
    }
    synth.speak(speech)
  }
  function hide() { if (document.hidden) stopVoice() }
  watch([busy, action, review], stopVoice, {flush:'sync'})
  onMounted(() => {
    voices()
    synth?.addEventListener('voiceschanged', voices)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', stopVoice)
  })
  onBeforeUnmount(() => {
    stopVoice()
    synth?.removeEventListener('voiceschanged', voices)
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', stopVoice)
  })
  return { consent, listening, hint, reading, voice, microphone, dictate, read, stopVoice }
}
