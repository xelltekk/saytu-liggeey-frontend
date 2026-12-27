import test from 'node:test'
import assert from 'node:assert/strict'
import {localAnswer} from '../src/components/assistantLanguage.mjs'
import {knowledge,sharedReads} from '../src/components/assistantKnowledge.mjs'

const rights=['factures','dashboard','stock','caisse']
const none=()=>assert.fail('Lecture inattendue')
const data={
  '/dashboard':{ca_mensuel:{labels:['Avril','Mai'],boutique:[420,500],facturation:[280,320],data:[700,820]},kpi:{ca_mois:820,ca_boutique_mois:500,ca_facturation_mois:320,ca_annee:950}},
  '/factures/stats':{encours_total:73,montant_retard:21},
  '/factures':{data:[],total:0},
  '/stocks/alerts':{data:[],resume:{rupture:0,total:0}},
  '/stocks/reapprovisionnement':{data:[]},
}
const get=url=>data[url]
test('Tournures courantes et salutations',async()=>{
  for(const q of ['Salam, on a vendu pour combien ce mois-ci ?','Ça dit quoi côté ventes nak ?','Naka les ventes ?','Combien on a fait ce mois ?']) {
    assert.match((await localAnswer(q,rights,get)).text,/820/,q)
  }
  for(const q of ['On me doit combien ?','Qui nous doit du khaliss ?','Qui me doit du xaalis rek ?','Qui a pas encore payé ?']) {
    assert.match((await localAnswer(q,rights,get)).text,/73 FCFA/,q)
  }
  assert.match((await localAnswer('Qu’est-ce qui est fini en boutique ?',rights,get)).text,/rupture/)
  assert.match((await localAnswer('On commande quoi ?',rights,get)).text,/commander/)
})
test('Le pronom ça ne déclenche pas un calcul et le jour ne devient pas le mois',async()=>{
  assert.match((await localAnswer('Ça veut dire quoi ?',rights,none)).text,/préciser/)
  assert.match((await localAnswer('On a fait combien aujourd’hui ?',rights,none)).text,/filtres/)
})
test('Plusieurs questions en parallèle, résultats dans l’ordre et suivi du dernier sujet',async()=>{
  const urls=[]
  let release
  const wait=new Promise(resolve=>{release=resolve})
  const result=localAnswer('CA du mois, ruptures de stock et quelles sont les factures en retard ?',rights,async url=>{
    urls.push(url); await wait; return get(url)
  })
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(urls.length,4)
  release()
  const answer=await result
  assert.match(answer.text,/820.*rupture.*21 FCFA/s)
  assert.equal(answer.context.kind,'invoices')
})
test('Comparaison des canaux et mutualisation des lectures',async()=>{
  let n=0
  for(const q of ['Compare la boutique et la facturation ce mois-ci','CA boutique et CA facturation']){
    const result=await localAnswer(q,rights,sharedReads(url=>{n++;return get(url)}))
    assert.match(result.text,/500.*320/s)
    assert.doesNotMatch(result.text,/820/)
  }
  assert.equal(n,2)
})
test('Accès indépendants et refus du serveur',async()=>{
  const result=await localAnswer('Impayés et ruptures de stock',['stock'],url=>{
    assert.equal(url,'/stocks/alerts'); return get(url)
  })
  assert.match(result.text,/accès.*rupture/s)
  await assert.rejects(localAnswer('CA et impayés',rights,async()=>{throw Error('403')}),/403/)
})
test('Aucune transformation des actions, questions nominatives ou négations',async()=>{
  for(const q of ['Envoie la facture F-202','Ne montre pas les impayés','Combien me doit Fatou ?','Crée un devis et ouvre la caisse','Et le mois dernier ?']){
    assert.equal(await localAnswer(q,rights,none),undefined)
  }
})
test('Un règlement mixte reste une procédure sans exécution',()=>{
  for(const q of ['Salam, je fais comment pour payer par Wave et cash nak ?','Comment payer en liquide et Orange Money ?']){
    assert.equal(knowledge(q,rights)?.context.id,'split')
    assert.equal(knowledge(q,[]),undefined)
  }
})
test('Comparaison mensuelle et dette dans la même demande',async()=>{
  const r=await localAnswer('Compare mon CA au mois dernier et qui nous doit du khaliss ?',rights,get)
  assert.match(r.text,/Écart.*120 FCFA.*73 FCFA/s)
  const both=await localAnswer('CA boutique et facturation le mois dernier',rights,get)
  assert.match(both.text,/420 FCFA.*280 FCFA/s)
  assert.match((await localAnswer('CA et impayés de mars',rights,none)).text,/séparément/)
})
