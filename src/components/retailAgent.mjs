import { amount } from './commercialAgent.mjs'
import { correction, money, modes, splitMode } from './agentEdits.mjs'

const units={'benn':1,'ñaar':2,'niaar':2,'niar':2,'ñett':3,'ñatt':3,'nett':3,'niett':3,'niatt':3,'ñeent':4,'ñent':4,'nieent':4,'juróom':5,'juroom':5,'fukk':10}
function quantity(s){
  return Object.hasOwn(units,s.toLowerCase())?units[s.toLowerCase()]:amount(s)
}

export function retailRequest(text){
  const q=text.trim().replace(/^(?:saytu|saytou|saïtu)[, ]+/i,'').replace(/[.!?]+$/,'').trim()
  const sale=q.match(/^(?:(?:(?:pr[eé]pare[rz]?|enregistre|fais) (?:une |la )?)?vente? (?:en |à la )?(?:caisse|case)(?: de)?|vends?(?: en caisse)?|jaay|jay|djaay)\b[, ]*/i)
  const expense=q.match(/^(?:(?:pr[eé]pare[rz]?|enregistre|angistre|ajoute|note|saisis)[, ]+(?:une |la )?)?d[eé]pense(?: de)?\b[, ]*/i)
  if(!sale&&!expense)return
  const {body,mode}=splitMode(q.slice((sale||expense)[0].length)
    .replace(/^(ñaar|niaar|ñett|ñeent|benn),\s+([\p{L} -]+),\s+(?:ci|si),?\s+(wave|orange money|free money)$/iu,'$1 $2 ci $3'))
  const draft={kind:sale?'sale':'expense',mode,transcript:text,term:'',value:''}
  if(/\b(?:puis|confirme|valide|annule|remise|demain|hier)\b|[;%]/i.test(body))return {...draft,mode:''}
  if(expense){
    const parts=body.match(/^(.+?)\s+(?:pour|de|en)\s+(.+)$/i)
    const value=money(parts?parts[1]:body)
    if(Number.isSafeInteger(value)&&value>0)draft.value=value
    if(parts)draft.term=parts[2].replace(/^(?:la |le |les |l['’])/i,'').trim()
  }else{
    if(/\s(?:et|plus|à|pour)\s/i.test(body))return draft
    const words=body.replace(/,\s*$/,'').split(/\s+/)
    for(let i=Math.min(words.length-1,8);i>0;i--){
      const n=quantity(words.slice(0,i).join(' '))
      if(Number.isSafeInteger(n)&&n>0){
        draft.value=n
        draft.term=words.slice(i).join(' ')
        return draft
      }
    }
    draft.term=body
  }
  return draft
}

export function retailCorrection(text,kind){
  const q=text.trim().replace(/[.!?]+$/,'')
  if(/\b(?:confirme|valide|annule|puis|supprime)\b/i.test(q))return
  const mode=correction(q,1,true)
  if(mode?.mode && Object.keys(mode).length===2)return {mode:mode.mode}
  if(kind==='expense'){
    if(mode?.value&&Number.isSafeInteger(mode.value)&&Object.keys(mode).length===2)return {value:mode.value}
    const m=q.match(/^(?:motif|libell[eé])\s+(.+)$/i)
    if(m)return {term:m[1]}
  }else{
    const m=q.match(/^(?:change la |mets la |la )?quantit[eé]\s+(?:[aà] )?(.+)$/i)
    const n=m&&quantity(m[1])
    if(Number.isSafeInteger(n)&&n>0)return {value:n}
    const row=correction(q,1)
    if(row?.product)return {term:row.product}
  }
}

export function validItem(p,n){
  return !!p?.id && !!p.libelle && Number.isSafeInteger(n) && n>0 &&
    Number(p.prix_vente_ht)>0 && Number.isFinite(Number(p.prix_vente_ht)*n) &&
    (p.type!=='produit'||!Number(p.gere_stock)||Number(p.stock_disponible)>=n)
}

const cash=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2})+' FCFA'
export function expenseSummary(form,category,account,session){
  return ['SAYTU AI · Dépense',form.libelle+' · '+category,form.date_depense,
    cash(form.montant)+' · '+(modes[form.mode_paiement]||form.mode_paiement),
    form.beneficiaire,form.reference_paiement,account,session,
    form.valider_directement?'Confirmer et valider cette dépense ?':'Enregistrer cette dépense en attente de validation ?'].filter(Boolean).join('\n')
}

export function saleSummary(cart,payments,total,customer,session,label){
  return ['SAYTU AI · Vente en caisse',session,customer||'Client comptoir',
    ...cart.map(p=>p.quantite+' × '+p.libelle+' · '+cash(p.prix_ttc)+(p.remise_pourcent?' · remise '+p.remise_pourcent+' %':'')),
    'Total · '+cash(total),...payments.map(p=>label(p.mode_paiement)+' · '+cash(p.montant)+(p.reference_paiement?' · '+p.reference_paiement:'')+
      (p.mode_paiement==='especes'?' · reçu '+cash(p.montant_recu||p.montant):'')),
    'Paiement reçu ? Confirmer la vente et la mise à jour du stock ?'].filter(Boolean).join('\n')
}
