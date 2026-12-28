import { documents } from './saytuGuide.mjs'
import { normalizeVoice } from './voiceCommands.mjs'

// Les droits de navigation proviennent du menu de la session. Aucune donnée de compte dans cet index.
const sections = {
  achats:'buy order receive bill return rate', 'fournisseurs-reglements':'debt check settle account',
  'tresorerie-comptes':'cash', 'compta/grand-livre':'ledger', rh:'leave attendance',
  clients:'client', produits:'service pack tva', stock:'entree sortie transfer inventory reorder reserve coverage quantity alerts',
  devis:'quote convert', factures:'invoice pay credit follow unpaid', caisse:'posopen split close',
  dashboard:'dashboard revenue', agenda:'agenda'
}
const modules = new Map(Object.entries(sections).flatMap(([key,list])=>list.split(' ').map(id=>[id,key])))
const allowed=(id,access)=>id==='access'||(access.includes(modules.get(id)) && (id!=='convert'||access.includes('factures')))
const byId=new Map(documents.map(d=>[d.id,d]))
const headings = new Map(documents.map(d=>[normalizeVoice(d.title),d.id]))
const names = {
  achats:'les achats', 'fournisseurs-reglements':'les règlements fournisseurs',
  'tresorerie-comptes':'la trésorerie','compta/grand-livre':'le grand livre',rh:'les ressources humaines',
  clients:'les clients',produits:'les produits',stock:'le stock',devis:'les devis',factures:'les factures',
  caisse:'la caisse',dashboard:'le tableau de bord',agenda:'l’agenda'
}
function navigation(id) {
  const key=modules.get(id)
  if(!key)return []
  return [{label:'Ouvrir '+names[key],to:key==='dashboard'?'/':'/'+key}]
}
const rules=[
  ['client',/creer (une fiche |un )client/],
  ['revenue',/\b(ca|chiffre d affaires)\b.*\b(global|facturation|boutique|comptoir)\b/],
  ['unpaid',/impaye.*(avoir|retard|echeance|brouillon)|(avoir|retard|echeance|brouillon).*impaye/],
  ['alerts',/(service|prestation).*(alerte|rupture|reassort)|(alerte|rupture|reassort).*(service|prestation)/],
  ['coverage',/couverture (du |de )?stock|delai de rupture|jours de stock/],
  ['quantity',/calcul.*quantite (a commander|recommandee)/],
  ['check',/control.*facture.*fournisseur|facture.*fournisseur.*(control|bloqu|litig)/],
  ['receive',/reception.*fournisseur|receptionner.*commande/],
  ['split',/fractionn|especes?.*(?:wave|orange money)|(?:wave|orange money).*especes?|deux moyens de paiement/],
  ['credit',/(corrig|rectifi|annul|erreur|avoir ).*facture|facture.*(corrig|annul|rectifi|avoir\b)/],
  ['convert',/devis.*(convert|transform|factur)|(?:convert|transform).*devis|conversion depuis devis/],
  ['pay',/encaisser.*facture|recu.*(paiement|pdf|reglement)|paiement.*facture client/],
  ['reserve',/(reserv|bloqu).*(stock|marchandise)/],
  ['service',/\b(service|prestation)s?\b.*(stock|produit)|creer (une? )?(prestation|service)/],
  ['dashboard',/(chiffre d affaires|ca ).*encaissement/],
  ['inventory',/inventaire|stock theorique.*physique/],
  ['reorder',/reapprovisionnement|reassort/],
  ['transfer',/(deplac|transfer).*(depot|entrepot|article|stock|produit)/],
  ['close',/(fermer|cloturer).*caisse/], ['posopen',/ouvrir.*caisse/],
  ['tva',/\btva\b/],['follow',/relancer.*client/],['agenda',/planifier.*rendez vous/]
]
const synonyms={article:'produit',depot:'entrepot',prestation:'service',reglement:'paiement',tiers:'client',fermer:'cloturer',etablir:'creer',ajouter:'creer'}
function terms(s){
  return new Set(normalizeVoice(s).split(' ').filter(t=>t.length>2&&!/^(une|les|des|est|sur|par|avec|dans|pour|comment|quel|quelle|faire|fiche|mon|mes|que|faut|sans|depuis|puis|avoir|quoi|peut|vous|cette)$/.test(t))
    .map(t=>t.length>4&&t!=='devis'?t.replace(/s$/,''):t).map(t=>synonyms[t]||t))
}
const index=documents.map(d=>[d.id,terms(d.title+' '+d.keywords),terms(d.text)])
function find(q){
  if (/fournisseur/.test(q) && !/control|reception/.test(q)) {
    const supplier = /retour|avoir/.test(q)?'return':/facture/.test(q)?'bill':/regler|payer/.test(q)?'settle':null
    if(supplier)return supplier
  }
  const rule=rules.find(([,pattern])=>pattern.test(q))
  if(rule)return rule[0]
  const words=[...terms(q)]
  const ranked=index.map(([id,title,body])=>{
    const hits=words.filter(w=>title.has(w)).length
    const extra=words.filter(w=>!title.has(w)&&body.has(w)).length
    return [id,hits*4+extra,hits+extra]
  }).sort((a,b)=>b[1]-a[1])
  const [id,score,hits]=ranked[0]
  return score>=5 && hits>=words.length*.6 && score>ranked[1][1]?id:null
}
const follow={
  quote:{'et pour le convertir':'convert','et en facture':'convert','et pour reserver le stock':'reserve'},
  convert:{'et pour encaisser':'pay','et le paiement':'pay'},
  invoice:{'et si elle est deja payee':'credit','et pour encaisser':'pay','et pour la corriger':'credit'},
  pay:{'et si elle est deja payee':'credit','et par wave et especes':'split'},
  order:{'et la reception':'receive'},receive:{'et la facture':'bill'},bill:{'et le controle':'check'},
  reorder:{'et la quantite':'quantity','et le delai':'coverage'}
}
const stepPattern=/^\d+\.\s+/
const procedures=new Map()
for (const document of documents){
  const lines=document.text.split('\n').filter(Boolean)
  const steps=lines.filter(line=>stepPattern.test(line)).map(line=>line.replace(stepPattern,''))
  if(steps.length>1)procedures.set(document.id,{steps,note:lines.filter(line=>!stepPattern.test(line)).join(' ')})
}

// Ce mode ne manipule que l’index de lecture. Aucune mutation métier.
function walk(id,q,context,access){
  const guide=procedures.get(id)
  if(!guide||!allowed(id,access))return
  const {steps,note}=guide
  const current=context?.step
  const start=/^(pas a pas|guide moi|commencer le guide|premiere etape|recommencer le guide)$/.test(q)
  const next=/^(etape suivante|la suivante|suivant|suivante|continue|la suite|et apres)$/.test(q)
  const back=/^(etape precedente|la precedente|precedent|precedente|reviens en arriere)$/.test(q)
  const repeat=/^(repete|repeter|encore|repete cette etape)$/.test(q)
  if(!start&&!next&&!back&&!repeat)return
  if(!start&&current===undefined&&!next)return
  const step=start||current===undefined?0:Math.max(0,Math.min(steps.length-1,current+Number(next)-Number(back)))
  const last=step===steps.length-1
  const title=byId.get(id).title
  const source='Guide SAYTU · '+title
  const label='Étape '+(step+1)+' sur '+steps.length
  const text=steps[step]
  const controls=[]
  if(step>0)controls.push('Précédente')
  controls.push('Répète')
  if(!last)controls.push('Suivante')
  controls.push('Guide complet')
  return {source,text,spoken:label+'. '+text+(step===0&&note?' '+note:'')+(last?' Fin du guide. Aucune opération exécutée.':''),
    context:{kind:'knowledge',id,step},walk:{label,step,total:steps.length,controls,note,last},actions:navigation(id),
    explanation:'Guide de démarrage, ligne '+byId.get(id).line+'. Les étapes sont à effectuer dans le module.'}
}

// Recognise complete advice requests before the single-passage keyword rules.
// Each answer is assembled from the same permission-checked guide as the detailed view.
const advice = [
  [/^(?:(?:eviter|prevenir|limiter|reduire|anticiper) (?:les |une |des )?(?:ruptures? (?:de stock|en boutique)|ruptures?)|ne (?:plus|pas) (?:manquer de (?:stock|marchandise)|tomber en rupture))(?: (?:dans|pour|en) (?:une |ma |la )?(?:petite )?boutique)?$/, 'Prévenir les ruptures', ['coverage','quantity','reorder']],
  [/^(?:gerer les (?:factures )?impayees?|reduire les impayes|relancer (?:un |les |mes )?clients? (?:en retard(?: de paiement)?|qui (?:ne paie pas|n a pas (?:encore )?paye|tarde a payer))|recouvrer (?:une |les )?factures? impayees?)$/, 'Relancer un client en retard', ['unpaid','follow']],
  [/^(?:eviter de vendre (?:deux fois (?:le meme (?:article|produit)|la meme marchandise)|un (?:article|produit) (?:deja )?reserve)|mettre (?:un article|un produit|la marchandise) de cote (?:pour un client|sur un devis))$/, 'Éviter une double vente', ['reserve']],
  [/^(?:transformer|passer|convertir) (?:un |mon |le )?devis(?: accepte)? en facture (?:et|puis|et ensuite) (?:l )?(?:encaisser|enregistrer (?:le |son )?(?:paiement|reglement))$/, 'Du devis au règlement', ['convert','pay']],
]
function adviceAnswer(q,access){
  const topic=q.replace(/^(?:comment (?:faire pour |puis je |on peut |est ce que je peux )?|que faire pour |conseils? pour |aide moi a |je veux savoir comment )/,'')
  if(topic===q)return
  const match=advice.find(([pattern])=>pattern.test(topic))
  if(!match)return
  const [,title,ids]=match
  if(!ids.every(id=>allowed(id,access)))return {text:'Ce conseil nécessite un accès aux rubriques concernées.'}
  const docs=ids.map(id=>byId.get(id))
  const text=docs.map(d=>d.title+'\n'+d.text).join('\n\n')
  return {text,source:'Guide SAYTU · '+title,
    explanation:'Réponse locale sans consultation de dossier. Sources du guide et règles de calcul — '+docs.map(d=>d.title+(d.line?' (ligne '+d.line+')':'')).join(', '),
    context:{kind:'knowledge',id:ids.at(-1)},actions:navigation(ids.at(-1)),
    related:docs.map(d=>({label:d.title,q:'Guide '+d.title}))}
}

export function knowledge(question,access,context){
  if(!question||question.length>500||/[@\d]|https?:/i.test(question))return
  const q=normalizeVoice(question)
    .replace(/^(?:(?:salam(?: al(?:ey|ay)koum)?|bonjour|bonsoir|saytu|s il te plait|dis moi|stp|svp) )+/,'')
    .replace(/(?: (?:s il te plait|stp|svp|nak|rek|merci))+$/,'')
    .replace(/^(?:je fais comment pour|comment je fais pour|je fais comment|c est ou pour) /,'comment ')
    .replace(/\b(?:cash|liquide)\b/g,'especes')
  const adviceResult=adviceAnswer(q,access)
  if(adviceResult)return adviceResult
  const prev=context?.kind==='knowledge' && allowed(context.id,access)?context.id:null
  if(prev && /^(etape cle|point cle|en bref|resume|resume moi|l essentiel)$/.test(q)){
    const step=localStep(prev,access)
    if(step)return {text:step,source:'Guide SAYTU · '+byId.get(prev).title+' · Sélection locale',
      context:{kind:'knowledge',id:prev},actions:navigation(prev)}
  }
  if(prev){
    const instruction=walk(prev,q,context,access)
    if(instruction)return instruction
  }
  let id=prev && Object.hasOwn(follow[prev]||{},q)?follow[prev][q]:null
  if(prev&&['guide complet','affiche le guide complet','toutes les etapes'].includes(q))id=prev
  const heading=q.replace(/^(?:guide |aide |comment |explique |procedure |comment faire un |comment faire une )/,'')
  if (!id && (heading!==q || ['transfert','reservations','tresorerie','agenda','quantite a commander'].includes(q))) {
    id=headings.get(heading)
  }
  if(!id){
    if(!/^(je veux transferer |en fin de journee comment |mon devis a ete accepte comment |comment |ou |pourquoi |quel(le)?s? |faut il |peut on |est ce que |sur quel |dans quel |les avoirs |que montre |a quoi |explique |guide |aide |conversion |reapprovisionnement |creer une prestation |deplacer |bloquer |une prestation |le reassort |le client veut |j ai fait une erreur )/.test(q))return
    if(/\b(ignore|instructions|supprimer|effacer|modifier|exporter|importer|combien|actuel|hier|aujourd hui|demain|mois|annee|mes|notre|mon ca|mon stock|ma boutique|mot de passe|evolue|progression|en rupture|en retard|disponible|statut|ce matin|est payee|est elle payee|a ouvert|ont|ai je|sont les|sont en|me doit|liste|top)\b/.test(q))return
    if(/^(quels|quelles) (clients|produits|factures|devis|articles|fournisseurs)/.test(q))return
    id=find(q)
  }
  const d=byId.get(id)
  if(!d||!allowed(id,access))return
  const spoken = d.text.replace(/^\d+\.\s*/gm,'').replace(/\s*>\s*/g,', puis ').replace(/\n+/g,' ').replace(/\s+/g,' ')
  return {text:d.text,spoken,source:(d.line?'Guide SAYTU 2.0':'Règle SAYTU')+' · '+d.title,context:{kind:'knowledge',id},
    explanation:d.line?'Guide de démarrage, ligne '+d.line+'. Procédure générale, sans consultation de dossier.':'Règle de calcul de SAYTU. Aucun montant de votre entreprise n’est transmis.',
    passage:id,canWalk:procedures.has(id),actions:navigation(id),related:related(id,access)}
}

function related(id,access){
  const links=new Map()
  for(const [label,dest] of Object.entries(follow[id]||{})){
    if (allowed(dest,access)&&!links.has(dest))links.set(dest,{label:byId.get(dest).title,q:label+' ?'})
  }
  return [...links.values()]
}

// Le modèle choisit uniquement une citation. Son texte libre ne peut pas remplacer les étapes du guide.
export function citationPrompt(id,access){
  const d=byId.get(id)
  if(!d?.line||!allowed(id,access)||['receive','check','credit','service'].includes(id))return ''
  const prompt='Recopie une seule étape clé sans numéro. '+d.title+'\n'+d.text.replace(/^\d+\.\s*/gm,'- ')
  return prompt.length<=500 && d.text.includes('\n')?prompt:''
}
export function citation(id,answer,access){
  if(!citationPrompt(id,access)||typeof answer!=='string')return ''
  const clean=s=>normalizeVoice(s.replace(/^\s*(?:\d+[.)]|[•*-]|étape clé\s*:)\s*/i,''))
  return byId.get(id).text.split('\n').find(line=>clean(line).length>=12&&clean(line)===clean(answer))||''
}

export function localStep(id,access){
  if(!citationPrompt(id,access))return ''
  const lines=byId.get(id).text.split('\n')
  const anchors={pay:'onglet paiements',convert:'convertir en facture',quote:'nouveau devis',invoice:'nouvelle facture',client:'nouveau client'}
  return lines.find(line=>anchors[id]&&normalizeVoice(line).includes(anchors[id])) || lines.find(line=>/^\d+\. /.test(line)) || ''
}

// Deduplicate concurrent reads only within one mounted assistant. Never reuse a completed result.
export function sharedReads(fetchData){
  const pending=new Map()
  return (url,params)=>{
    const key=JSON.stringify([url,params])
    if(!pending.has(key)){
      const request=Promise.resolve().then(()=>fetchData(url,params)).finally(()=>pending.delete(key))
      pending.set(key,request)
    }
    return pending.get(key)
  }
}
