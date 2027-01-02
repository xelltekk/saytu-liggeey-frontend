import test from 'node:test'
import assert from 'node:assert/strict'
import {bounds} from '../src/components/assistantWindow.mjs'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../src/components/SaytuAssistant.vue',import.meta.url),'utf8')
for(const [width,height] of [[320,480],[390,844],[558,858],[390,320],[900,400],[1440,900]]){
  test('Fenêtre et clavier '+width+'×'+height,()=>{
    const view={width,height,offsetTop:31,offsetLeft:5}
    for(const pos of [null,{x:-999,y:-999},{x:2000,y:3000}]){
      const r=bounds(view,pos,false)
      assert.ok(r.left>=5 && r.top>=31 && r.left+r.width<=width+5 && r.top+r.height<=height+31)
      assert.ok(r.width<width && r.height<height)
    }
    assert.deepEqual(bounds(view,null,true),{width,height,top:31,left:5})
  })
}
test('Réduction sans effacer le travail et sans bloquer la page',()=>{
  assert.doesNotMatch(source,/showModal\(/)
  assert.match(source,/function minimize\(\)\s*{\s*stopVoice\(\)\s*closeWindow\(\)/)
  assert.match(source,/brief && briefingOpen/)
  const footer=source.split('<footer')[1].split('</footer>')[0]
  assert.doesNotMatch(footer,/overflow-x-auto|v-for="q in analyses"|v-for="key in available"/)
  assert.match(footer,/Dicter une question/)
  assert.match(footer,/Votre question/)
})
