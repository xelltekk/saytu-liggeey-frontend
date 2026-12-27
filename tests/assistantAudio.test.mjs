import test from 'node:test'
import assert from 'node:assert/strict'
import {speechBuffer,voiceText} from '../src/components/assistantAudio.mjs'
import {voiceCommand} from '../src/components/voiceCommands.mjs'
import {knowledge,sharedReads} from '../src/components/assistantKnowledge.mjs'

const frame=(level=0,rate=48000)=>Float32Array.from({length:rate/10},(_,i)=>level*Math.sin(2*Math.PI*220*i/rate))
function feed(buffer,level,count,rate){
  let state
  const samples=frame(level,rate)
  for(let i=0;i<count;i++)state=buffer.push(samples)
  return state
}
test('voix faible, silence en début et fin, gain borné',()=>{
  const b=speechBuffer()
  feed(b,0.001,20)
  feed(b,0.006,10)
  assert.equal(feed(b,0,7),'listen')
  assert.equal(feed(b,0,1),'finish')
  const pcm=new Int16Array(b.audio())
  assert.equal(pcm.byteLength,16*3200)
  assert.ok(Math.max(...pcm)>600 && Math.max(...pcm)<=30000)
})
test('une pause interne et les consonnes restent dans la phrase',()=>{
  const b=speechBuffer(true)
  feed(b,0.7,3,44100)
  assert.equal(feed(b,0,13,44100),'listen')
  feed(b,0.3,4,44100)
  assert.equal(feed(b,0,14,44100),'finish')
  assert.equal(b.audio().byteLength,23*3200)
})
test('silence, souffle faible et impulsion isolée ne déclenchent aucun envoi',()=>{
  const b=speechBuffer()
  assert.equal(feed(b,0.001,75),'silence')
  assert.equal(b.audio(),null)
  b.push(frame(0.5))
  assert.equal(b.audio(),null)
  const c=speechBuffer()
  assert.equal(feed(c,0,75),'silence')
  assert.equal(c.audio(),null)
})
test('formats et durée acceptés par le serveur',()=>{
  const b=speechBuffer()
  assert.equal(feed(b,0.4,200),'finish')
  assert.equal(b.audio().byteLength,640000)
  const c=speechBuffer()
  feed(c,0.03,2)
  assert.equal(c.audio().byteLength,16000)
})
test('reconnaissance des variantes dictées sans inventer une opération',()=>{
  assert.equal(voiceText('Étape suivante.'),'Suivante')
  assert.equal(voiceText('Répétez, s’il vous plaît.'),'Répète')
  assert.equal(voiceText('Quel est mon C A du mois ?'),'Quel est mon CA du mois ?')
  assert.equal(voiceText('Payer 100 pour C A.'),'Payer 100 pour C A.')
  const q=voiceText('Saytou, ouvre les factures.')
  assert.equal(voiceCommand(q,['factures']).actions[0].voiceConfirm,true)
  assert.equal(voiceCommand(q,[]).actions,undefined)
})
test('raccourci immédiat limité aux procédures autorisées',()=>{
  const rights=['factures']
  const ctx=knowledge('Comment encaisser une facture ?',rights).context
  assert.match(knowledge('Étape clé',rights,ctx).text,/Paiements/)
  assert.equal(knowledge('Étape clé',[],ctx),undefined)
  assert.equal(knowledge('Étape clé',rights,null),undefined)
  assert.equal(knowledge('Étape clé',rights,{kind:'knowledge',id:'credit'}),undefined)
})
test('aucune mise en cache durable ni partage entre sessions',async()=>{
  let n=0
  const get=async()=>++n
  const a=sharedReads(get),b=sharedReads(get)
  assert.deepEqual(await Promise.all([a('/dashboard'),a('/dashboard'),b('/dashboard'),a('/dashboard',{veille:'alertes'})]),[1,1,2,3])
  assert.equal(await a('/dashboard'),4)
  let count=0
  const fail=sharedReads(async()=>{if(!count++)throw Error('test');return 42})
  await assert.rejects(fail('/dashboard'))
  assert.equal(await fail('/dashboard'),42)
})

import {businessAnswer} from '../src/components/assistantQuestions.mjs'
test('impayés, les deux lectures indépendantes commencent ensemble après contrôle des droits',async()=>{
  const calls=[]
  let release
  const stats=new Promise(resolve=>{release=resolve})
  const get=(url,params)=>{
    assert.equal(params.source,'facturation')
    calls.push(url)
    return url.endsWith('stats')?stats:Promise.resolve({total:0,data:[]})
  }
  await businessAnswer('Factures en retard',[],get)
  assert.deepEqual(calls,[])
  const pending=businessAnswer('Factures en retard',['factures'],get)
  assert.deepEqual(calls,['/factures/stats','/factures'])
  release({montant_retard:0})
  assert.match((await pending).text,/Factures en retard/)
})
