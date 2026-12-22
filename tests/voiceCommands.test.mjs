import test from 'node:test'
import assert from 'node:assert/strict'
import { voiceCommand, pcmBlock } from '../src/components/voiceCommands.mjs'

test('les commandes proposent un lien fixe selon les droits',()=>{
  for (const [text,key,path] of [
    ['Ouvre les factures.','factures','/factures'],
    ['Ouvre mon agenda','agenda','/agenda'],
    ['Prépare une facture','new-factures','/factures/nouveau'],
    ['Planifie un rendez-vous','new-agenda','/agenda/nouveau'],
    ['Ajoute un produit','new-produits','/produits/nouveau'],
    ['Enregistre un paiement','new-paiements','/paiements/nouveau'],
  ]) {
    assert.equal(voiceCommand(text,[]).actions,undefined)
    assert.deepEqual(voiceCommand(text,[key]).actions.map(a=>[a.to,a.voiceConfirm]),[[path,true]])
  }
  for(const q of ['supprime les factures','ouvre https://example.com','prépare un devis','et le mois dernier ?']) assert.equal(voiceCommand(q,[]),null)
})
test('100 ms de PCM mono quelle que soit la fréquence du micro',()=>{
  for (const n of [1600,4410,4800]) {
    const pcm=pcmBlock(new Float32Array(n).fill(-1))
    assert.equal(pcm.length,3200)
    assert.equal(new DataView(pcm.buffer).getInt16(3198,true),-32767)
  }
})
