import test from 'node:test'
import assert from 'node:assert/strict'
import {respond} from '../src/components/assistantCopilot.mjs'
import {watchPrompts,summary} from '../src/components/assistantWatch.mjs'
const a=['dashboard','factures','produits','stock','marginWatch']
const data={date:'2026-12-20',stock:{nombre:1,articles:[{reference:'P',libelle:'Test',restant:5,jours:null}]},
  echeances:[{niveau:1,nombre:2,montant:'120'}],priorites:[],
  marges:{nombre:1,sans_cout:1,total:{marge:'-5',ventes:'90'},articles:[{reference:'P',ventes:'90',cout:'95'}]},
  rapport:{debut:'2026-12-13',fin:'2026-12-19',ca:'120',precedent:'180'}}
test('Les six raccourcis sont locaux et demandent la bonne période',async()=>{
  const modes=[]
  for(const q of watchPrompts(a)) {
    const reply=await respond(q,a,async(url,p)=>{assert.equal(url,'/dashboard');modes.push(p.veille);return data})
    assert.ok(reply.rows.length)
    if(q.includes('Rapport')) assert.match(reply.text,/-60 FCFA/)
  }
  assert.deepEqual(modes,['alertes','alertes','alertes','alertes','jour','semaine'])
})
test('La veille respecte les droits et ne déduit aucune date sans consommation',async()=>{
  const warehouse=['dashboard','stock','produits']
  assert.match(summary(data,warehouse),/référence/)
  assert.match((await respond('Ruptures prévues',warehouse,async()=>data)).rows[1].detail,/inconnu/)
  assert.deepEqual(watchPrompts([...a,'salesOnly']),[])
  for(const q of ['Rentabilité','Risques d’impayés','Rapport du jour']) assert.match((await respond(q,warehouse,assert.fail)).text,/accès/)
})
test('Coûts manquants et ventes à perte sont distingués',async()=>{
  const {rows}=await respond('Comment améliorer ma rentabilité ?',a,async()=>data)
  assert.match(rows[1].title,/sans coût/)
  assert.match(rows.at(-1).detail,/sous le coût/)
})
test('Une alerte absente ne devient pas un risque inventé',async()=>{
  const res=await respond('Mes alertes',a,async()=>({date:data.date,echeances:[],stock:{nombre:0}}))
  assert.match(res.text,/Aucune alerte/)
})

test('La veille distingue le délai estimé des sorties absentes',async()=>{
  const sample=structuredClone(data)
  const p=sample.stock.articles[0]
  Object.assign(p,{restant:3,unite:'pièce',quantite_recommandee:7})
  for (const [jours,texte] of [[null,/Délai inconnu/],[0.5,/moins d’un jour/],[4.5,/4,5 jours/]]) {
    p.jours=jours
    const reply=await respond('Ruptures prévues',a,async()=>sample)
    assert.match(reply.rows[1].detail,/À commander · 7 pièces/)
    assert.match(reply.rows[1].detail,texte)
  }
})
