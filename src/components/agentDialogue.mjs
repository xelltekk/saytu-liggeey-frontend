import { modes, splitMode, money } from './agentEdits.mjs'
import { amount } from './commercialAgent.mjs'

const digits={benn:1,'ñaar':2,niaar:2,'ñett':3,'ñatt':3,nett:3,'ñeent':4,'ñent':4,'juróom':5,juroom:5,'juróom benn':6,'juróom ñaar':7,'juróom ñett':8,'juróom ñeent':9,fukk:10}
const numeral=s=>Object.hasOwn(digits,s.toLowerCase())?digits[s.toLowerCase()]:s
const clean=s=>s.trim().replace(/[.!]+$/,'').replace(/\s+/g,' ')
export function mixedRequest(text){
  return text.replace(/\s+(?:ba pare|gannaaw loolu|te nga)\s+(?=jaay|jay |bind|note |dépense|vends? |encaisse|fay na|prépare)/gi,' puis ')
    .replace(/(^|puis\s+)(?:nga\s+)?(?:jaayal|jaay ma|jaay|jay|vends?)\s+((?:juróom (?:benn|ñaar|ñett|ñeent)|[\p{L}]+))(?=\s)/giu,(_,start,n)=>start+'Vends '+numeral(n))
    .replace(/(^|puis\s+)bind(?:al)?\s+(?:une )?d[eé]pense /gi,'$1Note une dépense ')
    .replace(/(d[eé]pense (?:de )?|encaisse |fay na )junni (benn|ñaar|niaar|ñett|ñeent|juróom|juroom|fukk)(?=[ ,.]|$)/gi,(_,p,n)=>p+Number(numeral(n))*1000)
    .replace(/\s+ci\s+(?:w[eè]v|ou[eè]ve)(?=$|[., ]|!)/gi,' par Wave')
    .replace(/\s+ci\s+koppar(?=$|[., ]|!)/gi,' en espèces')
}
const modeOf=s=>{
  const {mode,body}=splitMode('par '+s)
  return !body && mode
}
export function answer(text,state){
  const {kind,field,line,mode}=state
  const q=clean(text).replace(/^(?:(?:finalement|non|plutôt|déedéet|deedeet)[, ]+)+/i,'')
    .replace(/^(?:(?:change|corrige) (?:le |la )?)?(montant|quantité|prix) (?:à )?junni (benn|ñaar|niaar|ñett|ñeent|juróom|juroom|fukk)$/i,(_,k,n)=>k+' '+Number(numeral(n))*1000)
    .replace(/^junni (benn|ñaar|niaar|ñett|ñeent|juróom|juroom|fukk)$/i,(_,n)=>String(Number(numeral(n))*1000))
  if(!q||/\b(?:confirme|valide|annule|supprime|enregistre|puis|sauf|pas|jamais|stop)\w*\b|[;?]/i.test(q))return ''
  const change=q.match(/^(?:remplace|change) (.+?) (?:par|avec) (.+)$/i)
  if(change){
    if(!mode || modeOf(change[1])!==mode || !modeOf(change[2]))return ''
    return 'mode par '+change[2]
  }
  if(/^(sale|expense|payment)$/.test(kind)){
    const method=q.replace(/^(?:mets |plutôt |ci |par |en |via )+/i,'')
    if(modeOf(method))return 'mode par '+method
  }
  const qty=q.match(/^(?:(ligne \d+) )?(?:mets?[- ]en|mets?|fais[- ]en|je veux|def ko) (.+)$/i)
  if(qty && !['expense','payment'].includes(kind)){
    const n=numeral(qty[2])
    if(Number.isFinite(amount(String(n))))return (qty[1]?qty[1]+' ':'')+'quantité '+n
  }
  if(/^(?:(?:la |sur la )?ligne |(?:change la |mets la |la )?quantit[eé] |mode |prix |client |produit |article |facture |montant |motif |libell[eé] |remise )/i.test(q))return q
  if((field==='quantity'||kind==='sale'&&field==='term') && Number.isFinite(amount(String(numeral(q)))))return (line||'')+'quantité '+numeral(q)
  if((field==='value'||field==='price') && Number.isFinite(money(q)))return (line||'')+(field==='price'?'prix ':'montant ')+q
  if(['term','product','customer'].includes(field)&&q.length<=90 && /[\p{L}]/u.test(q) && !/^(?:oui|non|ok|merci|annuler|vends?|note|encaisse|jaay|prépare|mets?)\b/i.test(q)){
    if(field==='customer'||kind==='payment')return 'client '+q
    return (line||'')+(kind==='expense'?'motif ':'produit ')+q
  }
  return q
}

export function guidance({kind,term,selected,options,loading,value,mode,customer,lines,draft}){
  const need=(field,question,line='')=>({kind,mode,field,question,line})
  if(draft)return need('','')
  if(kind==='order'){
    if(loading)return need('','Analyse en cours…')
    if(!selected)return need('customer',options.length?'Sélectionnez le client ou précisez son nom.':'Quelle commande habituelle ? Dites le nom du client.')
    return need('','Vérifiez les articles récurrents et les quantités.')
  }
  if(lines){
    if(customer.loading)return need('','Recherche du client…')
    if(!customer.selected)return need('customer',customer.options.length?'Quel client ? Sélectionnez la fiche ou précisez son nom.':'Pour quel client ? Dites son nom ou son code.')
    for(const [i,row] of lines.entries()){
      const l=lines.length>1?'ligne '+(i+1)+' ':''
      const ask=(f,q)=>need(f,(l?'Ligne '+(i+1)+' · ':'')+q,l)
      if(row.loading)return ask('','Vérification en cours…')
      if(!row.selected)return ask('product',row.options.length?'Quel article ? Sélectionnez la référence.':'Quel produit souhaitez-vous ?')
      if(!(row.quantity>0))return ask('quantity','Combien d’unités ?')
      if(row.price===''||row.price==null)return ask('price','Quel prix unitaire HT en FCFA ?')
      if(kind==='invoice'&&row.available!=null&&row.quantity>row.available)return ask('quantity','Stock insuffisant. Quelle quantité retenir ?')
    }
  }else{
    if(loading)return need('','Recherche en cours…')
    if(kind==='expense'?!term.trim():!selected)return need('term',kind==='expense'?'Quel est le motif de la dépense ?':kind==='payment'?(options.length?'Quelle facture ? Choisissez-la dans la liste.':'Quel client ou numéro de facture ?'):(options.length?'Quel article ? Choisissez sa référence.':'Quel article ? Dites son nom ou sa référence.'))
    if(!(value>0))return kind==='sale'?need('quantity','Combien d’unités ?'):need('value','Quel montant en FCFA ?')
    if(kind==='payment'&&value>Number(selected.reste_a_payer))return need('value','Le montant dépasse le solde. Quel montant retenir ?')
    if(kind==='sale'&&Number(selected.gere_stock)&&value>Number(selected.stock_disponible))return need('quantity','Stock insuffisant. Combien d’unités ?')
    if(!mode)return need('mode','Comment régler ? Dites « Wave », « Orange Money » ou « espèces ».')
  }
  return need('','Vérifiez les champs signalés avant de poursuivre.')
}

const names={order:'la commande',sale:'la vente',expense:'la dépense',payment:'le paiement',invoice:'la facture',quote:'le devis'}
const cash=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2})+' FCFA'
export function recap(kind,d){
  if(!d||!Object.hasOwn(names,kind))return null
  const phrase='Je confirme '+names[kind]
  let summary
  if(kind==='order')summary=[d.client.name,d.client.code,...d.lines.map(l=>l.quantite+' × '+l.designation+' à '+cash(l.prix)+' HT'),cash(d.lines.reduce((sum,l)=>sum+l.prix*l.quantite,0))+' HT'].join(' · ')
  else if(kind==='sale')summary=d.value+' × '+d.product.libelle+' · '+(d.product.reference||d.product.id)+' · '+cash(d.product.price*d.value)+' · '+modes[d.mode]
  else if(kind==='expense'||kind==='payment')summary=(kind==='expense'?d.term:d.name+' · '+d.number)+' · '+cash(d.value)+' · '+modes[d.mode]
  else summary=[d.client.nom,...d.lines.map(l=>l.quantity+' × '+l.product.libelle+' ('+(l.product.reference||l.product.id)+') à '+cash(l.price)+' HT · remise '+l.discount+' %'),cash(d.ttc)+' TTC'].join(' · ')
  return {phrase,summary,signature:JSON.stringify([kind,d])}
}
export function confirmed(words,previous,current){
  return !!previous && previous.signature===current?.signature &&
    clean(words).toLocaleLowerCase('fr').normalize('NFC')===previous.phrase.toLowerCase()
}
