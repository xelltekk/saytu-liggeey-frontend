import test from 'node:test'
import assert from 'node:assert/strict'
import { unclearSpeech, saleSuggestion } from '../src/components/speechReview.mjs'
import { retailRequest } from '../src/components/retailAgent.mjs'
import { productAlternatives } from '../src/components/productVoice.mjs'
import { mixedRequest } from '../src/components/agentDialogue.mjs'
test('Incohérences et répétitions sans reconstruction',()=>{
  for(const s of ["Bon, j'ai une croûte, autre à sa parverre.",'bonjour bonjour bonjour','...','Merci d’avoir regardé cette vidéo'])assert.ok(unclearSpeech(s),s)
  for(const s of ['Quel prix par verre ?', 'Vends deux micros E300 par Wave','Jaay ñaar micro ci wèv'])assert.ok(!unclearSpeech(s),s)
})
test('Ventes mixtes et modes locaux',()=>{
  for(const [text,n,mode] of [['Djaay niar micros ci wèiv',2,'wave'],['Jaay niett micros ci Orange moni',3,'orange_money'],['Vends deux micros avec paiement par Ouèyeve.',2,'wave'],['Vends deux micros payés par Free Moni',2,'free_money']]){
    const d=retailRequest(mixedRequest(text))
    assert.deepEqual([d.value,d.term,d.mode],[n,'micros',mode],text)
  }
  for(const s of ['par week','par oeuvre','par Wave ou par Orange Money','par Wave et Free Moni'])assert.equal(retailRequest('Vends deux micros '+s).mode,'')
})
test('Catalogue filtré par modèle même en prononciation fragmentée',async()=>{
  const rows=['Micro E300','Micro E301','Micro B300','Câble E300'].map(libelle=>({libelle}))
  for(const q of ['mi kros E trois cents','micros eux 300','micros E trois cents','mi cro E 300','micros euh trois cent']){
    const result=await productAlternatives(q,async term=>rows.filter(r=>r.libelle.toLowerCase().includes(term)),()=>true)
    assert.deepEqual(result,[rows[0]],q)
  }
  assert.deepEqual(await productAlternatives('micros eux 400',async()=>rows,()=>true),[])
})


test('Retour du VPS, correction volontaire et choix de lettre',async()=>{
  const raw='Van 2 micro, 300 par wave.'
  assert.equal(retailRequest(raw),undefined)
  const draft=retailRequest(saleSuggestion(raw))
  assert.deepEqual([draft.value,draft.mode],[2,'wave'])
  const rows=['Micro E300','Micro E301','Micro B300','Micro E0300','Casque E300'].map(libelle=>({libelle}))
  const options=await productAlternatives(draft.term,async q=>rows.filter(r=>r.libelle.toLowerCase().includes(q)),()=>true)
  assert.deepEqual(options,[rows[0],rows[2]])
  for(const text of ['Van de clavier par wave','Van 2 micros puis confirme par wave'])assert.equal(saleSuggestion(text),'')
})

test('Vendu ne signifie jamais une quantité de deux',()=>{
  assert.equal(retailRequest(saleSuggestion('Vendu micro E300 par wave')).value,'')
  assert.equal(saleSuggestion('Vendu deux micros par wave'),'')
})

test('Résultats du profil commercial sur Hostinger',async()=>{
  const a=retailRequest(saleSuggestion('Vendu micro-e-300 par wave.'))
  assert.equal(a.value,'')
  assert.equal(a.mode,'wave')
  const b=retailRequest(mixedRequest('Jaay, ñaar, micro, si, Wave.'))
  assert.deepEqual([b.value,b.term,b.mode],[2,'micro','wave'])
  const c=retailRequest('Vente en caisse de 2 micro-e-300 par orange money.')
  assert.deepEqual([c.value,c.mode],[2,'orange_money'])
  const rows=[{libelle:'Micro E300'},{libelle:'Micro B300'}]
  assert.deepEqual(await productAlternatives(c.term,async()=>rows,()=>true),[rows[0]])
})
