import { normalizeVoice, pcmBlock } from './voiceCommands.mjs'

// Each AudioWorklet block is 100 ms. Keep the original duration limit,
// including pauses. Only trim the edges, never a pause within a question.
export function speechBuffer(longPauses=false) {
  const frames=[]
  let first=-1, last=-1, voiced=0, peak=0, noise=0.0008
  function push(data) {
    if(frames.length>=200)return 'finish'
    let sum=0, square=0
    for(const x of data){sum+=x;square+=x*x}
    const rms=Math.sqrt(Math.max(0,square/data.length-(sum/data.length)**2))
    const index=frames.length
    frames.push({data:pcmBlock(data),rms})
    const threshold=Math.max(0.0025,Math.min(0.009,noise*2.8))
    if(rms>=threshold){
      if(first===-1)first=index
      voiced++
      last=index
      peak=Math.max(peak,rms)
    }else if(first===-1){
      noise=noise*.85+rms*.15
    }
    if(frames.length===200)return 'finish'
    if(voiced>=2 && index-last>=(longPauses?14:8))return 'finish'
    if(voiced<2 && index>=74 && index-last>=10)return 'silence'
    return 'listen'
  }
  function audio(){
    if(first<0 || voiced<2)return null
    const start=Math.max(0,first-3)
    const end=Math.min(frames.length,last+4)
    const pcm=new Uint8Array(Math.max(5,end-start)*3200)
    for(let i=start;i<end;i++)pcm.set(frames[i].data,(i-start)*3200)
    // Modest gain for quiet speakers. Preserve headroom and prevent clipping.
    if(peak<0.035){
      const view=new DataView(pcm.buffer)
      let max=1
      for(let i=0;i<pcm.length;i+=2)max=Math.max(max,Math.abs(view.getInt16(i,true)))
      const gain=Math.max(1,Math.min(4,0.035/peak,30000/max))
      for(let i=0;i<pcm.length;i+=2)view.setInt16(i,Math.round(view.getInt16(i,true)*gain),true)
    }
    return pcm.buffer
  }
  return {push,audio}
}

// Limit corrections to known expressions in speech. Never infer an action,
// client name, amount, reference or approval from a fuzzy transcription.
export function voiceText(raw){
  const text=raw.trim()
  const q=normalizeVoice(text)
  if(/^(etape )?suivan(te|t|tes)$/.test(q))return 'Suivante'
  if(/^(etape )?preceden(te|t|tes)$/.test(q))return 'Précédente'
  if(/^(repete|repeter|repetez)( s il vous plait)?$/.test(q))return 'Répète'
  if(/^(guide moi )?pas a pas$/.test(q))return 'Pas à pas'
  if(/^(quel est |donne moi |et )?(mon |le )?(c a|ca|chiffre d affaire)( |$)/.test(q)){
    return text.replace(/\bc[. -]+a\.?(?=\s|$|[?!,])/i,'CA').replace(/chiffre d['’ ]affaire\b/i,'chiffre d’affaires')
  }
  return text.replace(/^(?:saytu|saïtu|saïtou|saytou)[, ]+(?=(?:comment|quel|ouvre|affiche|montre|donne|et |répète|suivante|précédente)\b)/iu,'')
}
