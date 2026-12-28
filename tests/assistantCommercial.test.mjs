import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseAction,canPrepare,routes} from '../src/components/assistantActions.mjs'
import {voiceText} from '../src/components/assistantAudio.mjs'
import {amount,exactRecord,commercialPayload,stockCount,populateCommercial,retainOptions,confirmCommercial} from '../src/components/commercialAgent.mjs'
const client={id:8,nom:'Mamadou Diop'}
const product={id:12,libelle:'Ordinateur',prix_vente_ht:300000,taux_tva:18}
const row={selected:product,quantity:3,price:250000,available:3}
const example='Prépare une facture pour Mamadou Diop avec trois ordinateurs à 250 000 francs chacun et une remise de 5 %.'
test('Dictée complète, remise HT, TVA, choix de la fiche et reprise dans le formulaire',()=>{
  const a=parseAction(voiceText('Saytu, '+example))
  assert.equal(a.kind,'invoice')
  assert.equal(a.customer,client.nom)
  assert.deepEqual(a.lines,[{product:'ordinateurs',quantity:3,price:250000}])
  assert.equal(a.discount,5)
  const d=commercialPayload(a.kind,client,[row],a.discount)
  assert.deepEqual([d.ht,d.tax,d.ttc],[712500,128250,840750])
  const form={lignes:[{}]}
  populateCommercial(form,d,()=>assert.fail(),(i,p)=>form.lignes[i].produit_id=p.id)
  assert.deepEqual(form,{client_id:8,lignes:[{produit_id:12,quantite:3,prix_unitaire_ht:250000,remise_pourcent:5}]})
})
test('Devis multiligne et montants français',()=>{
  const a=parseAction('Fais un devis pour Atlas avec deux souris à cinq mille francs et un clavier à vingt et un mille francs avec une remise de dix pour cent')
  assert.equal(a.customer,'Atlas')
  assert.equal(a.discount,10)
  assert.deepEqual(a.lines,[{product:'souris',quantity:2,price:5000},{product:'clavier',quantity:1,price:21000}])
  assert.equal(amount('deux cent cinquante mille'),250000)
  assert.equal(amount('quatre-vingt-dix'),90)
  assert.equal(amount('2,5'),2.5)
  assert.equal(parseAction('Crée une facture pour 3 écrans à 120000 FCFA pour le client Atlas').customer,'Atlas')
})
test('Aucune autorisation de validation vocale ni transformation d’une annulation',()=>{
  for(const q of ['Je confirme','Valide la facture','Annule la facture','Envoie la facture','Ne crée pas de facture'])assert.equal(parseAction(q),null)
  const access=['new-factures','clients','produits','factures']
  assert.ok(canPrepare('invoice',access))
  for(const key of access)assert.equal(canPrepare('invoice',access.filter(k=>k!==key)),false)
  assert.equal(routes.invoice,'facture-create')
})
test('Aucun transfert si prix ambigu, résultat absent, quantité invalide ou doublon',()=>{
  for(const patch of [{selected:null},{quantity:0},{price:-1},{loading:true},{price:''},{price:NaN},{quantity:0.0001}])
    assert.equal(commercialPayload('invoice',client,[{...row,...patch}],0),undefined)
  assert.equal(commercialPayload('invoice',client,[row,row],0),undefined)
  assert.equal(commercialPayload('invoice',null,[row],0),undefined)
  assert.equal(commercialPayload('invoice',client,[row],101),undefined)
  assert.equal(parseAction('Crée une facture pour Atlas avec deux claviers à prix réduit').lines[0].price,'')
  assert.equal(parseAction('Crée une facture pour Atlas avec deux claviers et une remise de 500 francs').discount,'')
})
test('Stock disponible après réservations, données incomplètes, insuffisance',()=>{
  const a={produit_id:12,quantite:'4',quantite_reservee:'3'}
  const available=stockCount({total:2,data:[a,a]},12)
  assert.equal(available,2)
  assert.equal(stockCount({total:2,data:[a]},12),null)
  assert.equal(stockCount({total:1,data:[a]},13),null)
  assert.equal(stockCount({total:0,data:[]},12),0)
  assert.equal(commercialPayload('invoice',client,[{...row,available}],5),undefined)
  assert.ok(commercialPayload('quote',client,[{...row,available}],5))
})
test('Conserver les fiches hors première page et toutes les lignes',()=>{
  const d=commercialPayload('quote',client,[row,{...row,selected:{...product,id:13}}],0)
  const clients=[],products=[product],form={lignes:[{}]}
  retainOptions(d,clients,products)
  assert.equal(clients[0].nom,client.nom)
  assert.equal(products.length,2)
  populateCommercial(form,d,()=>form.lignes.push({}),(i,p)=>form.lignes[i].id=p.id)
  assert.equal(form.lignes[1].id,13)
})
for(const name of ['Facture','Devis'])test(name+' : annulation avant écriture et confirmation du montant corrigé',async()=>{
  const s=readFileSync(new URL('../src/components/'+name+'Form.vue',import.meta.url),'utf8')
  const part=s.slice(s.indexOf('async function handleSubmit()'),s.indexOf('  saving.value = true',s.indexOf('async function handleSubmit()')))
  assert.ok(part.includes('confirmCommercial('))
  const form={client_id:8,lignes:[{designation:'Clavier',quantite:2,prix_unitaire_ht:9000}]}
  const submit=Function('confirmCommercial','window','form','clients','totalTtc','assistantDraft','props',
    'const errors={},errorMessages={},saving={},validateCommercialDocument=()=>({}),formatPrice=String;'+part+' return true } return handleSubmit()')
  for(const ok of [false,true]){
    const win={confirm:m=>{assert.match(m,/Mamadou Diop/);assert.match(m,/18000/);return ok}}
    const confirm=Function('window','return ('+confirmCommercial.toString()+')')(win)
    assert.equal(await submit(confirm,win,form,{value:[client]},{value:18000},{},{}),ok?true:undefined)
  }
})

test('Transcriptions réelles du VPS : aucun rapprochement silencieux sur un nom déformé',()=>{
  const a=parseAction('Prépare, une facture pour atteler avec trois ordinateurs à 250 000 francs chaque un et une remise de 5%.')
  assert.equal(a.customer,'atteler')
  assert.deepEqual(a.lines,[{product:'ordinateurs',quantity:3,price:250000}])
  assert.equal(a.discount,5)
  const b=parseAction('Prépare un devis pour hat-la avec deux claviers à 15 000 francs chacun.')
  assert.equal(b.customer,'hat-la')
  assert.equal(b.lines[0].price,15000)
  const result={total:1,data:[{id:17,nom:'Atlas'}]}
  assert.equal(exactRecord(a.customer,result,false),null)
  assert.equal(exactRecord(b.customer,result,false),null)
  assert.equal(exactRecord('atlas',result,false).id,17)
  assert.equal(exactRecord('atlas',{...result,total:2},false),null)
})

test('Deuxième dictée réelle : les prix sont conservés, sans inventer le client',()=>{
  const a=parseAction('Prépare une facture pour être là avec trois ordinateurs à 250 000 francs chaque un et une remise de 5 %')
  assert.equal(a.lines[0].price,250000)
  assert.equal(a.discount,5)
  const b=parseAction('Prépare un devis pour être là, avec deux claviers à 15 000 francs chacants.')
  assert.equal(b.customer,'être là')
  assert.equal(b.lines[0].price,15000)
  assert.equal(parseAction('Prépare une facture pour Atlas avec deux claviers à 15.000 francs').lines[0].price,'')
})
