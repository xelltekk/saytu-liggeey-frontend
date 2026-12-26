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
  ['split',/fractionn|especes?.*wave|wave.*especes?|deux moyens de paiement/],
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
export function knowledge(question,access,context){
  if(!question||question.length>500||/[@\d]|https?:/i.test(question))return
  const q=normalizeVoice(question).replace(/^(saytu |s il te plait |dis moi )/,'').replace(/ s il te plait$/,'')
  const prev=context?.kind==='knowledge' && allowed(context.id,access)?context.id:null
  let id=prev && Object.hasOwn(follow[prev]||{},q)?follow[prev][q]:null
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
    passage:id,actions:navigation(id),related:related(id,access)}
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
  const prompt='Guide SAYTU. Choisis une étape importante. Réponds seulement par le texte exact de cette étape sans numéro. '+d.title+'\n'+d.text.replace(/^\d+\.\s*/gm,'- ')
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
