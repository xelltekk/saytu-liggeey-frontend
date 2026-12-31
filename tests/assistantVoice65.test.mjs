import test from 'node:test'
import assert from 'node:assert/strict'
import { compatibleModels, productAlternatives } from '../src/components/productVoice.mjs'
import { microphoneError } from '../src/components/voiceDiagnostics.mjs'

const catalog=['Micro E300','Micro E3000','Micro F300','Micro E301','Clavier','Micro E300 Pro','Tableau blanc'].map((libelle,id)=>({id,libelle,reference:'PR2606-000'+id}))
const find=q=>productAlternatives(q,async term=>catalog.filter(r=>r.libelle.toLowerCase().includes(term)),()=>true)
for(const q of ['micros E300','mikro E 300','mycro E300','micros e-300']){
  test(q, async()=>assert.deepEqual((await find(q)).map(r=>r.id),[0,5]))
}
test('singulier, pluriel et prononciation',async()=>{
  for(const q of ['claviers','clavié','klaviers'])assert.equal((await find(q))[0]?.libelle,'Clavier')
  assert.equal((await find('tableaux blancs'))[0]?.libelle,'Tableau blanc')
})
test('strict model, no approximation of codes',async()=>{
  assert.equal(compatibleModels('micro E300',catalog[1]),false)
  assert.equal(compatibleModels('PR2606-0000',catalog[0]),true)
  for(const q of ['AB123','E300','micros E302','PR2606-0009'])assert.deepEqual(await find(q),[])
})
test('stale response dropped, bounded requests',async()=>{
  let current=true,calls=0
  assert.deepEqual(await productAlternatives('micros E300',async()=>{calls++;current=false;return catalog},()=>current),[])
  assert.equal(calls,1)
  await productAlternatives('micros E300',async()=>{calls++;return []},()=>true)
  assert.equal(calls,3)
})
for(const [phase,name,re] of [['device','NotFoundError',/distance/],['device','NotReadableError',/occupé/],['device','NotAllowedError',/refusé/],['device','OverconstrainedError',/incompatible/],['module','AbortError',/Module/],['context','NotAllowedError',/son/],['capture','Error',/interrompue/],['device','Error',/entrée audio/]]){
  test(phase+' '+name,()=>assert.match(microphoneError({name},phase),re))
}
