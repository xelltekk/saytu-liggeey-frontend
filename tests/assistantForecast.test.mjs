import test from 'node:test'
import assert from 'node:assert/strict'
import { forecastPrompts } from '../src/components/assistantForecast.mjs'
import { respond } from '../src/components/assistantCopilot.mjs'

const series = values=>values.map(montant=>({montant,nombre:3}))
const access=['dashboard','cashForecast','factures']
const data={date:'2026-12-20',ventes:series([100,100,100,40]),retards:{nombre:2,montant:700},
  tresorerie:{solde:350,periodes:series([-100,-100,-200,-150]).map((r,i)=>({...r,sorties:i===3?300:150}))}}
const ask=(q,ctx)=>respond(q,access,async (url,p)=>{
  assert.equal(url,'/dashboard')
  assert.ok(['ventes','tresorerie','anomalies'].includes(p.previsions))
  return data
},ctx)

test('les trois raccourcis appellent les analyses locales',async()=>{
  assert.equal(forecastPrompts(access).length,3)
  for(const q of forecastPrompts(access)) assert.ok((await ask(q)).explanation)
})
test('vente moyenne des trois dernières périodes et scénarios',async()=>{
  const r=await ask('Prévision du CA')
  assert.deepEqual(r.projections.map(x=>x.amount),['80 FCFA','160 FCFA','240 FCFA'])
  assert.match(r.projections[1].range,/80 FCFA à 200 FCFA/)
  assert.equal((await ask('Et à 60 jours ?',r.context)).projections.length,1)
  assert.match((await ask('Prévision du CA boutique')).text,/global/)
})
test('trésorerie nette projetée, sans ajouter les impayés',async()=>{
  const r=await ask('Quelle sera ma trésorerie dans 90 jours ?')
  assert.equal(r.projections[0].amount,'-100 FCFA')
  assert.match(r.warning,/négatif/)
  const next=await ask('Et à 60 jours ?',r.context)
  assert.equal(next.projections[0].amount,'50 FCFA')
  assert.match(next.warning,/découvert/)
  assert.match((await ask('Prévision de trésorerie à 15 jours')).text,/Choisissez/)
})
test('anomalies expliquées avec seuils et droits de consultation',async()=>{
  const a=await ask('Détecter les anomalies')
  assert.equal(a.rows.length,3)
  assert.match(a.rows[0].title,/-60 %/)
  assert.match(a.rows[2].title,/\+100 %/)
  const restricted=await respond('Anomalies',['dashboard','factures'],async()=>data)
  assert.equal(restricted.rows.length,2)
  assert.doesNotMatch(restricted.text,/solde/)
})
test('aucun appel hors périmètre',async()=>{
  for(const a of [['dashboard','salesOnly','factures'],['stock'],['factures']]) {
    assert.deepEqual(forecastPrompts(a),[])
    for(const q of forecastPrompts(access)) assert.match((await respond(q,a,()=>assert.fail())).text,/accès/)
  }
})
test('une période manquante ou une devise incompatible bloque le calcul',async()=>{
  for(const row of [{nombre:0,montant:0},{nombre:1,montant:null}]){
    const r=await respond('Prévision du CA',access,async()=>({...data,ventes:[...series([1,2,3]),row]}))
    assert.equal(r.projections,undefined)
    assert.match(r.text,/indisponible/)
  }
  const r=await respond('Anomalies',access,async()=>({date:data.date}))
  assert.match(r.text,/Aucun contrôle disponible/)
})
