import { retailRequest } from './retailAgent.mjs'
import { paymentRequest } from './agentEdits.mjs'
import { commercialRequest } from './commercialAgent.mjs'
const trim = value => (value || '').trim().replace(/^[,: ]+|[?.!, ]+$/g,'')
export const labels = {sale:'Vente en caisse',expense:'Préparer une dépense',payment:'Préparer un encaissement',invoice:'Préparer une facture',client:'Créer un client',quote:'Préparer un devis',task:'Planifier une action',reminder:'Rédiger une relance'}
export const routes = {order:'business-detail',sale:'caisse',expense:'depense-create',payment:'facture-detail',invoice:'facture-create',client:'client-create',quote:'devis-create',task:'prospection-action-create'}

export function canPrepare(kind,access) {
  if (kind==='habits' || kind==='order')return ['factures','clients','produits'].every(k=>access.includes(k)) && (kind==='habits'||access.includes('createOrder'))
  if (kind==='sale')return access.includes('caisse')&&access.includes('sellPOS')
  if (kind==='expense')return access.includes('depenses')&&access.includes('createExpense')
  if (kind==='client') return access.includes('createClient')
  if (kind==='payment') return !access.includes('salesOnly') && ['collectInvoice','factures','paiements','new-paiements'].every(k=>access.includes(k))
  if (kind==='invoice') return ['new-factures','factures','clients','produits'].every(p=>access.includes(p))
  if (kind==='quote') return access.includes('createQuote') && access.includes('produits')
  if (kind==='task') return access.includes('createTask') && access.includes('clients')
  return kind==='reminder' && (access.includes('devis') || (access.includes('factures') && !access.includes('salesOnly')))
}

function localDate(d) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}

export function parseAction(text,context,now=new Date()) {
  const retail=retailRequest(text)
  if(retail)return retail
  const payment=paymentRequest(text)
  if(payment)return payment
  const q=trim(text).replace(/^(?:saytu|saïtu|saytou|saïtou)[, ]+/i,'').replace(/^(?:peux.tu|pourrais.tu) /i,'')
  const spoken=q.replace(/^(prépare|prepare|crée|cree|fais|ajoute|enregistre),\s+(?=(?:une? |la |le )?(?:facture|devis)\b)/i,'$1 ')
  const start=spoken.match(/^(?:crée[rz]?|cree[rz]?|ajoute[rz]?|enregistre[rz]?|prépare[rz]?|prepare[rz]?|fais|faire|planifie[rz]?|programme[rz]?|organise[rz]?|rédige[rz]?|redige[rz]?|nouveau|nouvelle)(?:[- ](?:moi|lui))?\s+(?:(?:un|une|le|la|mon|ma|des)\s+)?(?:(?:nouveau|nouvelle)\s+)?(client|facture|devis|action|tâche|tache|rendez[- ]vous|rdv|appel|visite|relance|rappel)\b/i)
  if (!start) return null
  const subject=start[1].toLowerCase()
  const rest=trim(spoken.slice(start[0].length))
  const current=context?.clients?.length===1 ? context.clients[0] : null
  if (subject==='client') {
    const email=rest.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] || ''
    const telephone=rest.match(/\+?\d(?:[ .-]*\d){7,14}/)?.[0] || ''
    const name=rest.replace(email,'').replace(telephone,'').split(/[,;]|\s+(?:tél(?:éphone)?|tel(?:ephone)?|e-?mail|mail|à|ville)\s*:? /i)[0]
    const ville=rest.match(/(?:^|\s)(?:à|ville\s*:?)\s+(.+?)(?=\s+(?:tél|tel|mail|email|\+?\d)|[,;]|$)/i)?.[1]
    return {kind:'client',nom:trim(name.replace(/^(?:nommé|appelé)\s+/i,'')),email,telephone,ville:trim(ville)}
  }
  if(subject==='facture' || (subject==='devis' && (/\b(?:avec|comprenant|contenant|remise|plus|et)\b|[;à]|,\s+|\s+a\s+\d/i.test(rest) || /^(?:pour )?(?:un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix) /i.test(rest)))){
    return commercialRequest(subject==='facture'?'invoice':'quote',rest,current)
  }
  if (subject==='devis') {
    const parts=rest.replace(/^(?:pour|de)\s+/i,'').split(/\s+(?:pour(?: le client)?|au client|client)\s+/i)
    const item=parts[0].match(/^(\d+(?:[.,]\d+)?)(?:\s*[x×]\s+|\s+)(.+)$/i)
    return {kind:'quote',quantity:item?Number(item[1].replace(',','.')):1,product:trim(item?.[2] || parts[0]),
      customer:trim(parts[1]) || current?.name || ''}
  }
  if (subject==='relance' && !/^(?:planifie|programme|organise)/i.test(q)) {
    if (current && /[- ]lui /i.test(q)) return null
    return {kind:'reminder',topic:/facture|paiement|règlement|\bFA[-\d]/i.test(rest)?'paiement':'devis',
      reference:rest.match(/\b(?:FA|DV|DE)[\w-]*\d[\w-]*\b/i)?.[0] || ''}
  }
  const clock=rest.match(/(?:^|\s)(?:à\s*)?([01]?\d|2[0-3])(?:h|:)([0-5]\d)?(?=\s|$)/i)
  const day=rest.match(/aujourd.hui|après-demain|demain|\b\d{4}-\d\d-\d\d\b|\b\d\d\/\d\d\/\d{4}\b/i)?.[0]?.toLowerCase()
  const date=new Date(now)
  if (day?.endsWith('demain')) date.setDate(date.getDate()+(day==='demain'?1:2))
  const iso=day?.includes('/')?day.split('/').reverse().join('-'):/^\d/.test(day || '')?day:day?localDate(date):''
  const customer=trim(rest.match(/(?:^|\s)(?:avec|pour|chez|du client|de)\s+(?:le client\s+)?(.+?)(?=\s+(?:aujourd.hui|après-demain|demain|à \d|le \d|\d{1,2}[h:])|[,;]|$)/i)?.[1])
  return {kind:'task',customer:customer || current?.name || '',objet:trim(q.slice(start[0].length-subject.length)),
    type_action:/relance|rappel/.test(subject)?'relance':/visite|rdv|rendez/.test(subject)?'visite':subject==='appel'?'appel':'autre',
    date_action:iso && clock ? iso+'T'+clock[1].padStart(2,'0')+':'+(clock[2]||'00'):''}
}

export function transferPayload(model,customer,product) {
  if (model.kind==='client' && model.nom.trim()) return {nom:model.nom.trim(),ville:model.ville.trim(),email:model.email.trim(),telephone:model.telephone.trim()}
  if (model.kind==='task' && customer?.id && model.objet.trim() && model.date_action) {
    return {client_id:customer.id,objet:model.objet.trim(),date_action:model.date_action,type_action:model.type_action}
  }
  if (model.kind==='quote' && product?.id && Number.isFinite(model.quantity) && model.quantity>0 && (!model.customer.trim() || customer?.id)) {
    return {client_id:customer?.id || null,product,quantity:model.quantity}
  }
  return null
}
