import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
const root=new URL('../src/components/',import.meta.url).href
const src=readFileSync(new URL(root+'assistantVoice.mjs'),'utf8').replace(/^import .*$/gm,'').replace('export function','function')
const ref=value=>({value})
for(const state of ['module','NotFoundError','NotAllowedError','NotReadableError','disconnect','success','silent','local','unclear','confirm','cancel'])test('Micro · '+state,async()=>{
 let port,words,posts=0,closes=0,stops=0
 const track={stop(){stops++}}
 const ctx={AbortController,...await import(root+'voiceDiagnostics.mjs'),...await import(root+'speechReview.mjs'),ref,shallowRef:ref,window:{AudioContext:true,AudioWorkletNode:true},document:{hidden:false},setTimeout,clearTimeout,watch(){},onMounted(){},onBeforeUnmount(){},captureUrl:'local',speechBuffer:()=>({audio:()=>new Uint8Array(32)}),AudioContext:class{
 async resume(){} async close(){closes++}
 audioWorklet={addModule:async()=>{if(state==='module')throw Error()}}
 createMediaStreamSource(){return {connect(){}}}
 },AudioWorkletNode:class{port=port={};connect(){} disconnect(){}},
 navigator:{mediaDevices:{getUserMedia:async()=>{if(state.startsWith('Not'))throw {name:state};return {getTracks:()=>[track],getAudioTracks:()=>[track]}}}},
 api:{post:async()=>{posts++;return {data:{text:state==='unclear'?"Bon, j'ai une croûte, autre à sa parverre.":'Vends deux micros E300 par Wave'}}}}}
 vm.runInNewContext(src,ctx)
 const input=ref('')
 const v=ctx.useAssistantVoice(input,ref(false),ref({kind:'sale'}),ref(null),{access:['caisse']})
 v.microphone()
 assert.equal(posts,0)
 const local=['local','silent'].includes(state)
 const approval=['confirm','cancel'].includes(state)
 if(local)v.testMicro()
 else if(approval)v.confirmVoice(t=>words=t)
 else v.dictate()
 await new Promise(r=>setImmediate(r))
 if(local){
   for(let i=0;i<30;i++)port.onmessage({data:new Float32Array(32).fill(state==='local'?0.1:0)})
   assert.match(v.hint.value,state==='local'?/Signal détecté/:/trop faible/)
 }
 if(approval){
   if(state==='cancel')v.stopVoice()
   await v.finish()
   assert.equal(words,state==='confirm'?'Vends deux micros E300 par Wave':undefined)
   assert.equal(input.value,'')
 }
 if(state==='unclear'){
   await v.finish()
   assert.match(input.value,/parverre/)
   assert.match(v.hint.value,/incertaine/)
   assert.equal(v.conversation.value,false)
 }
 if(state==='disconnect')track.onended()
 if(state==='success'){await v.finish();assert.match(input.value,/E300/)}
 assert.equal(v.listening.value,false)
 assert.equal(posts,Number(state==='unclear'||state==='success'||state==='confirm'))
 assert.equal(closes,1)
 assert.equal(stops,Number(approval||local||['unclear','success','disconnect'].includes(state)))
})
