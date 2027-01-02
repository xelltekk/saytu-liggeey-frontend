import { amount } from './commercialAgent.mjs'

const plain=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ')
const sound=s=>plain(s).replace(/[^a-z0-9]/g,'').replace(/ph/g,'f').replace(/ou/g,'u')
  .replace(/h/g,'').replace(/([a-z])\1+/g,'$1').replace(/s$/,'')
function similarityCost(a,b){
  const cost=distance(a,b)/Math.max(a.length,b.length)
  if(cost<=0.4 || Math.min(a.length,b.length)<4 || /\d/.test(b))return cost
  const consonants=s=>s.replace(/[aeiouy]/g,'')
  const x=consonants(a),y=consonants(b)
  // A weak phonetic match is always ranked after spelling matches.
  if(x.length>=2 && y.length>=2 && x[0]===y[0] && distance(x,y)<=1 &&
    /^[aeiouy]/.test(a)===/^[aeiouy]/.test(b) && cost<=0.67)return 0.4
  return cost
}
function distance(a,b){
  const costs=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=1;i<=a.length;i++){
    let last=costs[0]++
    for(let j=1;j<=b.length;j++){
      const old=costs[j]
      costs[j]=Math.min(old+1,costs[j-1]+1,last+Number(a[i-1]!==b[j-1]))
      last=old
    }
  }
  return costs[b.length]
}

// Suggestions only. Never use phonetics for SKUs, account IDs or amounts.
export function suggestionsFor(term,records,product){
  // Senegalese spellings and common French speech variants only influence suggestion order.
  const phonetic=product?sound:s=>sound(s).replace(/ndiaile?/g,'nday').replace(/ndiaye?|ndiay|ndiai|njay|ndjaye?/g,'nday')
    .replace(/dialo|jalo/g,'dyalo').replace(/gueye|geye|gey/g,'gey')
    .replace(/d[iy]op|jop/g,'dyop').replace(/mamad[ou]|mamd[ou]/g,'mamadu').replace(/fatumat[au]|fatumata/g,'fatumata').replace(/sise|cise/g,'sise').replace(/xadi|kadi/g,'kadi').replace(/(a[iy]sat)u/g,'aisatu').replace(/^sat[ou]n?day/,'aisatunday').replace(/mba[ck]e/g,'mbake')
  const parts=s=>plain(s).split(/[\s-]+/).map(phonetic).filter(Boolean).sort().join('')
  const key=phonetic(term)
  const ordered=product?'':parts(term)
  if(key.length<4 || key.length>70 || /\d/.test(term))return []
  return records.map(record=>{
    const label=product?record.libelle:record.nom
    const names=[label,...String(label||'').split(/\s+/)].map(phonetic).filter(n=>n.length>=3&&n.length<=90)
    const reversed=!product && ordered && ordered===parts(label)
    const score=reversed?0:Math.min(...names.map(n=>similarityCost(key,n)))
    return {record,score}
  }).filter(x=>x.score<=0.4).sort((a,b)=>a.score-b.score).slice(0,6).map(x=>x.record)
}

export const modes={wave:'Wave',orange_money:'Orange Money',free_money:'Free Money',especes:'Espèces',virement:'Virement',cheque:'Chèque',carte_bancaire:'Carte bancaire'}
const normalMode=s=>plain(s).replace(/^(?:ouaive|weave|waive|weve|weiv|ouaiv|oueiv|oueive|oueyve|oueyeve)$/,'wave')
  .replace(/^orange[, -]+(?:monnaie|monney|money|moni)$/,'orange money').replace(/^free[, -]+(?:monnaie|monney|money|moni)$/,'free money')
  .replace(/^om$/,'orange money')
const modeOf=s=>({wave:'wave','orange money':'orange_money','free money':'free_money',espece:'especes',especes:'especes',cash:'especes',liquide:'especes',virement:'virement',cheque:'cheque','carte bancaire':'carte_bancaire'})[normalMode(s)]
const clean=s=>s.trim().replace(/[.!?]+$/,'').trim()
export function money(s){
  const raw=plain(s).replace(/\s*(?:f\s*cfa|francs?(?: cfa)?|cfa|f)$/,'')
  if(/\d\s*[-‐‑]|[-‐‑]\s*\d/.test(raw)||/[.,]\d{3}$/.test(raw)||/^-/.test(raw))return NaN
  const n=amount(raw)
  return Number.isFinite(n)&&Number.isSafeInteger(Math.round(n*100))&&Number(n.toFixed(2))===n?n:NaN
}

export function splitMode(text){
  // Ambiguous sounds like "week" and competing payment methods require manual selection.
  const matches=[...text.matchAll(/(?:^|[, ]+)(?:(?:avec )?(?:paiement|pay[eé]e?s?)\s+)?(?:par|via|en|avec|sur|ci)\s+(wave|weave|waive|ouaive|w[èe]ve|w[èe]iv|ouaiv|ou[èée]ive?|ou[èée]ye?ve|orange[, -]+(?:money|monney|monnaie|moni)|om|free[, -]+(?:money|monney|monnaie|moni)|esp[eè]ces?|cash|liquide|virement|ch[eè]que|carte bancaire)(?=\s|[,.]|$)/gi)]
  if(matches.length!==1)return {body:text,mode:''}
  const m=matches[0]
  const body=text.replace(m[0],' ').replace(/\s+/g,' ').trim().replace(/,$/,'')
  if(/\b(?:wave|weave|waive|orange[ -]+mon\w+|free[ -]+mon\w+|cash|ou|via|par|esp[eè]ces?)\b/i.test(body))return {body:text,mode:''}
  return {body,mode:modeOf(m[1])}
}

export function paymentRequest(text){
  const q=clean(text).replace(/^(?:saytu|saytou|saïtu)[, ]+/i,'')
  const start=q.match(/^(?:encaisse[rz]?|fay na|(?:enregistre[rz]?|angist(?:e|re),?|prépare[rz]?|prepare[rz]?) (?:un |le |l.)?(?:paiement|encaissement|règlement|reglement)(?: de)?)\b[, ]*/i)
  // A garbled opening may only open a blank editor, never infer the payment details.
  if(!start){
    // Incomplete speech is never evidence that money was received.
    if (/^(?:fay|fait) \d.*francs?\b.*(?:wave|orange|free money)/i.test(q)) {
      const hint=q.match(/\b(?:pour|pourraient)\s+([\p{L} ’'-]{4,70})$/iu)
      return {kind:'payment',term:hint?.[1]||'',value:'',mode:'',transcript:text}
    }
    if(/^(?:enqu[eé]s?|en cas) \d.*francs?\b/i.test(q))return {kind:'payment',term:'',value:'',mode:'',transcript:text}
    return
  }
  const {body,mode}=splitMode(q.slice(start[0].length))
  const result={kind:'payment',term:'',value:'',mode,transcript:text}
  const m=body.match(/^(.+?)[, ]+(?:pour|de|sur|du|chez)\s+(?:(?:la |le )?(?:facture|client)\s+)?(.+)$/i)
  const n=money(m?m[1]:body)
  if(n>0)result.value=n
  if(m)result.term=clean(m[2]).replace(/^(?:numéro|numero|n°)\s*/i,'')
  if(/\b(?:et|puis|confirme|valide|demain|hier)\b/i.test(result.term)||/%/.test(result.term))result.value=''
  return result
}

export function correction(text,count,payment=false){
  let q=clean(text).replace(/^(?:saytu[, ]+|non[, ]+|plutôt )+/i,'')
  if(!q||q.length>250||/\b(?:confirme|valide|envoie|supprime|enregistre|encaisse|annule|paye)\w*/i.test(q))return
  const prefix=q.match(/^(?:sur |pour )?(?:la )?ligne (une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|\d+)[,: ]+/i)
  if(prefix)q=q.slice(prefix[0].length)
  const index=prefix?amount(prefix[1])-1:0
  if(!Number.isInteger(index)||index<0||index>=count||(payment&&prefix))return
  const patch={index}
  const parts=q.split(/,?\s+(?:et|puis)\s+(?=(?:change|mets|applique|modifie|passe|la |le |une |remise|prix|quantit|montant|mode))/i)
  for(let part of parts){
    part=part.replace(/^(?:(?:change|modifie|mets|met|passe|applique|fixe|corrige|remplace)\s+)?(?:(?:la|le|une|un)\s+)?/i,'')
    const m=part.match(/^(quantit[eé]|prix(?: unitaire)?(?: ht)?|remise|client|produit|article|montant|mode(?: de paiement)?|facture)\s+(?:(?:[àa]|de|par|pour|est|en|sur)\s+)?(.+)$/i)
    if(!m)return
    const k=plain(m[1]).split(' ')[0], v=clean(m[2])
    const field=payment&&k==='client'?'term':({quantite:'quantity',prix:'price',remise:'discount',produit:'product',article:'product',client:'customer',montant:'value',mode:'mode',facture:'term'})[k]
    if(!v||Object.hasOwn(patch,field)||payment!==['value','mode','term'].includes(field))return
    if(['quantity','price','product'].includes(field)&&count>1&&!prefix)return
    if(prefix && ['discount','customer'].includes(field))return
    if(['customer','product','term'].includes(field)){
      if(parts.length!==1||v.length>100||/[<>@%]/.test(v))return
      patch[field]=v
    }else if(field==='mode'){
      if(!Object.hasOwn(modes,modeOf(v)))return
      patch.mode=modeOf(v)
    }else{
      if(field==='discount'&&!/(%|pour cent)$/i.test(v))return
      const n=field==='quantity'?amount(v):money(field==='discount'?v.replace(/\s*(?:%|pour cent)$/i,''):v)
      if(!Number.isFinite(n)||n<0||(!n&&field!=='discount')||(field==='discount'&&n>100))return
      patch[field]=n
    }
  }
  return patch
}

export function collectible(f){
  return !!f?.id && !!f.numero && !!f.client_id && !!f.client?.nom && f.type==='standard' &&
    ['validee','envoyee','impayee','partiellement_payee','en_retard','echue'].includes(f.statut) &&
    ['FCFA','XOF'].includes(f.devise) && Number.isFinite(Number(f.reste_a_payer)) && Number(f.reste_a_payer)>0.01
}
export function paymentDraft(invoice,value,mode){
  if(!collectible(invoice)||!Object.hasOwn(modes,mode)||!Number.isFinite(value)||value<=0||
    value>Number(invoice.reste_a_payer)||Number(value.toFixed(2))!==value)return null
  return {id:invoice.id,number:invoice.numero,client:invoice.client_id,name:invoice.client.nom,
    balance:Number(invoice.reste_a_payer),currency:invoice.devise,value,mode}
}
export function sameInvoice(d,f){
  return collectible(f)&&String(f.id)===String(d.id)&&f.numero===d.number&&f.client_id===d.client&&
    f.client.nom===d.name&&Number(f.reste_a_payer)===d.balance&&f.devise===d.currency
}
export function paymentSummary(d,date,reference){
  return ['SAYTU AI Agent · Paiement déjà reçu',d.name+' · '+d.number,
    d.value.toLocaleString('fr-FR')+' '+d.currency+' · '+modes[d.mode]+' · '+date,
    reference?'Référence · '+reference:'', 'Solde après paiement · '+(d.balance-d.value).toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+d.currency,
    'Confirmer l’enregistrement comptable ? Aucun transfert bancaire ne sera effectué.'].filter(Boolean).join('\n')
}
