import { parseAction,canPrepare } from './assistantActions.mjs'

export function habitIntent(text){
  const q=text.trim().replace(/^(?:saytu|saytou|saïtu)[, ]+/i,'').replace(/[.!?]+$/,'').trim()
  const m=q.match(/^(?:(?:(?:pr[eé]pare[rz]?|refais|montre(?:-moi)?|affiche|cr[eé]e|quelles sont)\s+)?(?:(?:une|les|la|sa|ses)\s+)?(?:commandes? habituelles?|habitudes? d['’ ]achats?)(?:\s+(?:de|du|pour|chez|d['’])\s*(?:(?:le |la )?client[e]? )?(.+))?|(?:que commande|qu['’]achète)\s+(?:habituellement|souvent)\s+(.+))$/i)
  if(!m)return
  return {kind:'habits',term:(m[1]||m[2]||'').trim(),transcript:text}
}

const supported=['invoice','quote','expense','sale','payment','habits']
export function planOperations(text,access){
  // Only split explicit boundaries. Keep lists of products and French numbers intact.
  const parts=text.trim().split(/\s*(?:;|(?:,\s*)?\b(?:et puis|puis|puits(?=,)|ensuite)\b[,:]?|(?:,\s*|\bet\s+)(?=(?:pr[eé]pare|cr[eé]e|enregistre|ajoute|vends?|encaisse|note|jaay|fais|vente en caisse|dépense de|commande habituelle)\b))\s*/i)
  if(parts.length===1)return null
  const steps=parts.map(s=>s.replace(/^[, ]+|[, .!]+$/g,'').trim())
  const models=steps.map(q=>{
    // "Vends deux" may be transcribed as "vendu". Keep uncertain fields empty.
    if(/^(?:vendu|van de)\s+/i.test(q)){
      const name=q.replace(/^(?:vendu|van de)\s+/i,'').split(/\s+(?:par|en|via|avec)\s+/i)[0]
      return {kind:'sale',value:'',mode:'',term:name,transcript:q}
    }
    const model=habitIntent(q)||parseAction(q,null)
    if(model&&['expense','sale','payment'].includes(model.kind)&&!model.mode){
      model.term=model.term.replace(/\s+(?:par|via)\s+(?:orange[ -]men[ée]|orange[ -]monnet|oeuvre|week)$/i,'')
    }
    return model
  })
  if(!models.some(m=>supported.includes(m?.kind)))return null
  if(steps.length>5||steps.some(q=>!q||/\b(?:confirme|valide|supprime|annule|automatiquement|même client|pour lui|pour elle)\b/i.test(q))||
    models.some(m=>!supported.includes(m?.kind))){
    return {error:'Séparez deux à cinq opérations par « puis ». Précisez le client dans chaque demande. Aucune opération lancée.'}
  }
  if(models.some(m=>!canPrepare(m.kind,access)))return {error:'Droits insuffisants pour cette série. Aucune opération lancée.'}
  return {steps:steps.map((text,i)=>({text,model:models[i]}))}
}

export function buildOrder(history,items){
  const selected=items.filter(i=>i.chosen)
  if(!history?.client?.id||!selected.length||selected.length>10||
     selected.some(i=>!i.id||!Number.isFinite(i.quantity)||i.quantity<=0||i.quantity>=1000000||Number(i.quantity.toFixed(3))!==i.quantity||
       !(Number(i.price)>0&&Number(i.price)<100000000)||!Number.isFinite(Number(i.price))||i.vat==null||!(Number(i.vat)>=0&&Number(i.vat)<=100)))return null
  return {client:{...history.client},lines:selected.map(i=>({produit_id:i.id,designation:i.name,quantite:String(i.quantity),prix:String(i.price),tva:String(i.vat)}))}
}

export function confirmOrder(draft,form){
  if(!draft || draft.client.id!==Number(form.client_id) || form.devise!=='XOF' || form.statut!=='brouillon'||!form.lines?.length)return false
  const lines=form.lines.map(l=>l.quantite+' × '+l.designation+' · '+l.prix+' FCFA HT · TVA '+l.tva+' %')
  const total=form.lines.reduce((sum,l)=>sum+Number(l.prix)*Number(l.quantite),0)
  if(!Number.isFinite(total))return false
  return window.confirm(['SAYTU AI · Commande client en brouillon',draft.client.name+' · '+draft.client.code,form.titre,form.date_debut,
    ...lines,'Total HT estimé · '+total.toLocaleString('fr-FR')+' FCFA','Enregistrer ce brouillon ? Aucune livraison ni facturation automatique.'].join('\n'))
}
