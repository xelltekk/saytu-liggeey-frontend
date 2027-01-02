import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import api from '@/services/api'
import captureUrl from './speechCapture.js?url&no-inline'
import { unclearSpeech, repeatHint, saleSuggestion } from './speechReview.mjs'
import { speechBuffer, voiceText } from './assistantAudio.mjs'
import { normalizeVoice } from './voiceCommands.mjs'
import { microphoneError } from './voiceDiagnostics.mjs'

export function useAssistantVoice(input, busy, action, review, props, ask, history) {
  const longPauses = ref(false)
  const synth = window.speechSynthesis
  const lastDictation=ref('')
  const listening = ref(false), consent = ref(false), hint = ref('')
  const reading = shallowRef(null), voice = shallowRef(null)
  const conversation = ref(false), sending = ref(false)
  const testing=ref(false), level=ref(0)
  let session, utterance, turns = 0, nextTurn
  const voices = () => { voice.value = synth?.getVoices().find(v => v.localService && /^fr(-|_|$)/i.test(v.lang)) }
  function release(s) {
    clearTimeout(s.timer)
    s.node?.disconnect()
    s.stream?.getTracks().forEach(t=>t.stop())
    if (s.ctx && s.ctx.state !== 'closed') s.ctx.close().catch(()=>{})
    s.stream = s.node = s.ctx = null
  }
  function stopVoice(message='') {
    testing.value=false
    level.value=0
    clearTimeout(nextTurn)
    const last = session
    session = null
    if (last) { last.controller.abort(); release(last) }
    if (utterance) { utterance=null; synth.cancel() }
    reading.value = null
    conversation.value = consent.value = listening.value = sending.value = false
    hint.value = typeof message === 'string' ? message : ''
  }
  function microphone() {
    if (listening.value || sending.value || consent.value || conversation.value) return stopVoice()
    stopVoice()
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode || !window.AudioContext) {
      return stopVoice('Micro indisponible sur ce navigateur. Utilisez la saisie au clavier.')
    }
    consent.value = true
  }
  function dictate(dialog=false) {
    if (!consent.value || busy.value || (action.value && (dialog || !(action.value.lines || ['habits','payment','sale','expense'].includes(action.value.kind)))) || review.value) return
    consent.value=false
    conversation.value=dialog
    turns=0
    listen()
  }
  function testMicro(){
    if(!consent.value || busy.value)return
    consent.value=false
    testing.value=true
    listen()
  }
  function confirmVoice(onTranscript){
    if(!consent.value || busy.value || !action.value || input.value.trim())return
    consent.value=false
    listen(onTranscript)
  }
  async function listen(onTranscript) {
    if (document.hidden || busy.value || (action.value && (conversation.value || !(action.value.lines || ['habits','payment','sale','expense'].includes(action.value.kind)))) || review.value) return stopVoice()
    const s = {onTranscript,local:testing.value,controller:new AbortController(), buffer:speechBuffer(longPauses.value), before:input.value.trimEnd()}
    session=s
    listening.value=true
    hint.value='Autorisez le microphone…'
    s.timer=setTimeout(()=>{ if (session===s) stopVoice('Délai dépassé. Réessayez.') },30000)
    let phase='context'
    try {
      s.ctx = new AudioContext()
      await s.ctx.resume()
      if (session!==s) return
      phase='module'
      await s.ctx.audioWorklet.addModule(captureUrl)
      if (session!==s) return
      phase='device'
      const stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      if (session!==s) return stream.getTracks().forEach(t=>t.stop())
      s.stream=stream
      phase='capture'
      const track=stream.getAudioTracks()[0]
      if(!track || track.readyState==='ended')return stopVoice(microphoneError({name:'NotFoundError'},'device'))
      track.onended=()=>{
        if(session===s && listening.value)stopVoice('Microphone déconnecté. Rebranchez-le puis relancez la dictée.')
      }
      const node=s.node=new AudioWorkletNode(s.ctx,'saytu-capture')
      node.onprocessorerror=()=>{
        if(session===s && listening.value)stopVoice(microphoneError(null,'capture'))
      }
      s.ctx.createMediaStreamSource(stream).connect(node)
      node.connect(s.ctx.destination)
      let frames=0, audible=0
      hint.value=s.local?'Parlez pendant trois secondes. Test local sans envoi.':'Je vous écoute…'
      node.port.onmessage=({data})=>{
        if (session!==s || sending.value) return
        if(s.local){
          const rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/Math.max(1,data.length))
          level.value=Math.min(100,Math.round(rms*800))
          if(rms>0.008)audible++
          if(++frames>=30)stopVoice(audible>=3?'Signal détecté. Micro coupé. Aucun son envoyé.':'Signal trop faible. Vérifiez l’entrée audio et le volume du micro. Aucun son envoyé.')
          return
        }
        const state=s.buffer.push(data)
        if (state==='finish') finish()
        else if (state==='silence') stopVoice('Aucune parole détectée. Micro coupé.')
      }
    } catch (e) {
      if (session===s) stopVoice(microphoneError(e,phase))
    }
  }
  async function finish() {
    const s=session
    if (!s || !listening.value) return
    if(s.local)return stopVoice('Test interrompu. Aucun son envoyé.')
    const pcm=s.buffer.audio()
    if (!pcm) return stopVoice('Parole trop courte ou inaudible. Rapprochez-vous du micro et réessayez.')
    listening.value=false
    sending.value=true
    release(s)
    hint.value='Transcription sur Hostinger…'
    const module=props.access.find(k=>['dashboard','prospection','devis','factures','stock','caisse','depenses'].includes(k))
    try {
      const {data}=await api.post('/saytu-ai/transcribe',pcm,{
        signal:s.controller.signal, timeout:30000,
        headers:{'Content-Type':'application/octet-stream','X-Saytu-Voice':'consent','X-Saytu-Module':module},
      })
      if (session!==s) return
      const words=data.text?.trim()
      if (!words) return stopVoice('Aucune parole reconnue.')
      if(s.onTranscript){
        stopVoice()
        return s.onTranscript(words)
      }
      const text=[s.before,words].filter(Boolean).join(' ')
      if (text.length>500) return stopVoice('Dictée trop longue. Réessayez plus brièvement.')
      lastDictation.value=text
      if (!action.value && saleSuggestion(text)) {
        input.value=text
        return stopVoice('Avez-vous voulu dire « Vends » ? Vérifiez la dictée avant de continuer.')
      }
      if (unclearSpeech(words) || unclearSpeech(text)) {
        input.value=text
        return stopVoice(repeatHint)
      }
      if (!conversation.value) {
        input.value=text
        return stopVoice(action.value?'Relisez la correction puis appuyez sur Appliquer.':'Vérifiez le texte, puis appuyez sur la flèche.')
      }
      if (/^(stop|arrete|arreter|terminer|fin de conversation|coupe le micro)( s il te plait| s il vous plait)?$/.test(normalizeVoice(words))) return stopVoice('Conversation terminée.')
      const previous=history.value.at(-1)
      s.answering=true
      hint.value='Recherche dans SAYTU…'
      await ask(voiceText(words),true)
      if (session!==s) return
      const answer=history.value.at(-1)
      if (!answer || previous===answer || action.value || review.value) return stopVoice()
      sending.value=false
      session=null
      const pause=++turns>=6 || answer.draft || answer.actions?.some(a=>a?.voiceConfirm)
      if (pause) conversation.value=false
      hint.value=pause?'Micro coupé. Vérifiez la réponse.':'Conversation en cours'
      speak(answer,!pause)
    } catch(e) {
      if (session===s) stopVoice(({422:'Parole non reconnue. Réessayez.',429:'Limite atteinte. Réessayez dans une minute.'})[e.response?.status] || 'Transcription indisponible. Utilisez le clavier.')
    }
  }
  function read(item) {
    const same=reading.value===item
    stopVoice()
    if (!same) speak(item,false)
  }
  function speak(item,again) {
    if (!voice.value || document.hidden) return stopVoice()
    const text=[item.spoken || item.text,...(item.projections || []).map(p=>'À '+p.days+' jours, '+p.amount),item.warning,item.plan].filter(Boolean).join('. ')
    const speech=new SpeechSynthesisUtterance(text.replace(/FCFA/g,'francs CFA'))
    speech.voice=voice.value
    speech.lang=voice.value.lang
    reading.value=item
    utterance=speech
    speech.onend=speech.onerror=event=>{
      if (utterance!==speech) return
      utterance=null
      reading.value=null
      if (event.type==='error') return stopVoice('Lecture interrompue. Micro coupé.')
      if (again && conversation.value) nextTurn=setTimeout(listen,300)
    }
    synth.speak(speech)
  }
  function hide() { if (document.hidden) stopVoice() }
  watch([action,review],()=>stopVoice(),{flush:'sync'})
  watch(busy,v=>{ if (v && !session?.answering) stopVoice() },{flush:'sync'})
  onMounted(()=>{ voices(); synth?.addEventListener('voiceschanged',voices); document.addEventListener('visibilitychange',hide); window.addEventListener('pagehide',stopVoice) })
  onBeforeUnmount(()=>{ stopVoice(); synth?.removeEventListener('voiceschanged',voices); document.removeEventListener('visibilitychange',hide); window.removeEventListener('pagehide',stopVoice) })
  return {lastDictation,testMicro,testing,level,confirmVoice,longPauses,consent,listening,hint,reading,voice,microphone,dictate,read,stopVoice,conversation,sending,finish}
}
