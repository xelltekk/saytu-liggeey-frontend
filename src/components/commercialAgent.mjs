const units = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize'.split(' ')
const numbers = new Map(units.map((x,i)=>[x,i]))
numbers.set('une',1)
for(const [word,n] of Object.entries({dix:10,vingt:20,trente:30,quarante:40,cinquante:50,soixante:60,'quatre vingt':80})){
  numbers.set(word,n)
  for(let i=1;i<(n===60||n===80?20:10);i++){
    const suffix=units[i] || 'dix '+units[i-10]
    numbers.set(word+([1,11].includes(i)&&n!==80&&n!==10?' et ':' ')+suffix,n+i)
  }
}
function hundreds(s){
  if(numbers.has(s))return numbers.get(s)
  const m=s.match(/^(?:(un|deux|trois|quatre|cinq|six|sept|huit|neuf) )?cents?(?: (.+))?$/)
  return m ? (numbers.get(m[1])||1)*100+(m[2]?numbers.get(m[2]):0) : NaN
}
export function amount(raw){
  if(/^\s*-/.test(raw))return NaN
  const s=raw.toLowerCase().replace(/[-‐‑]/g,' ').replace(/\s+/g,' ').trim()
  if(/^[0-9]+(?: [0-9]{3})*(?:[.,]\d{1,3})?$/.test(s))return Number(s.replaceAll(' ','').replace(',','.'))
  const m=s.match(/^(?:(.+) )?mille(?: (.+))?$/)
  return m ? (m[1]?hundreds(m[1]):1)*1000+(m[2]?hundreds(m[2]):0) : hundreds(s)
}
const clean=s=>s.trim().replace(/^[,; ]+|[.,;!? ]+$/g,'')
function parseLine(text){
  let name=clean(text),quantity=null,price=null
  const priced=name.match(/^(.+?)\s+(?:à|a|au prix de)\s+(.+)$/i)
  if(priced){
    name=priced[1]
    const raw=priced[2].replace(/\s+ht$/i,'').replace(/\s+(?:chacune?|chacants|chaque ans?|chaque une?(?: éne)?|pièce|l.unit[eé])$/i,'').replace(/\s*(?:f\s*cfa|francs?(?:\s*cfa)?|cfa|f)$/i,'')
    // Ambiguous thousands separators and unsupported precision require manual entry.
    price=/[.,]\d{3}$/.test(raw)?NaN:amount(raw)
    if(!Number.isFinite(price))price=''
  }
  const words=name.split(/\s+/)
  for(let n=Math.min(10,words.length-1);n>0;n--){
    const value=amount(words.slice(0,n).join(' '))
    if(Number.isFinite(value)){quantity=value;name=words.slice(n).join(' ').replace(/^[x×] /,'');break}
  }
  return {product:clean(name),quantity:quantity??'',price}
}

export function commercialRequest(kind,rest,current){
  let body=clean(rest.replace(/^(?:pour|de)\s+/i,'')),discount=0
  const rebate=body.match(/(?:^|[\s,]+)(?:(?:avec|et) )?(?:une |la )?remise(?: globale)?(?: de)?\s+(.+?)\s*(%|pour cent)$/i)
  if(rebate){
    discount=amount(rebate[1])
    if(!Number.isFinite(discount))discount=''
    body=clean(body.slice(0,rebate.index))
  } else if(/\bremise\b|%|pour cent/i.test(body))discount=''
  const front=body.match(/^(.+?)[, ]+(?:avec|comprenant|contenant|pour)\s+(.+)$/i)
  const back=body.match(/^(.+?)\s+(?:pour(?: le client)?|au client|client)\s+(.+)$/i)
  let customer=current?.name||'',items=body
  if(back){items=back[1];customer=back[2]}
  else if(front){customer=front[1];items=front[2]}
  else if(kind==='invoice' && /^pour /i.test(rest) && !parseLine(body).quantity){customer=body;items=''}
  // Do not split the conjunction inside a French number.
  items=items.replace(/\b(vingt|trente|quarante|cinquante|soixante) et (un|une|onze)\b/gi,'$1-et-$2')
  const lines=items.split(/\s*(?:;|,(?!\d)|\bplus\b|\bet\b(?=\s+(?!un(?:e)?\s+(?:mille|cent)\b|onze\b)(?:\d|une?\b|deux\b|trois\b|quatre\b|cinq\b|six\b|sept\b|huit\b|neuf\b|dix\b)))\s*/i).map(parseLine)
  return {kind,overflow:lines.length>10,customer:clean(customer.replace(/^(?:le client|la cliente|client)\s+/i,'')),lines:lines.slice(0,10),discount}
}

// Catalogue search is fuzzy. A single approximate result still needs a human choice.
export function exactRecord(term,result,product){
  if(Number(result?.total)!==1 || result.data?.length!==1)return null
  const record=result.data[0]
  const cleanName=value=>String(value??'').normalize('NFC').toLocaleLowerCase('fr').trim().replace(/\s+/g,' ')
  const q=cleanName(term)
  const names=product?[record.reference,record.libelle]:[record.nom,record.code]
  return q && names.some(name=>cleanName(name)===q) ? record : null
}

export function stockCount(result,id){
  if(!Array.isArray(result?.data)||result.total==null||Number(result.total)!==result.data.length)return null
  let total=0
  for(const row of result.data){
    if(Number(row.produit_id)!==Number(id)||row.quantite==null||row.quantite_reservee==null)return null
    const q=Number(row.quantite),r=Number(row.quantite_reservee)
    if(!Number.isFinite(q+r)||q<0||r<0)return null
    total+=Math.max(0,q-r)
  }
  return Math.round(total*1000)/1000
}
export function commercialPayload(kind,client,rows,discount){
  if(!['quote','invoice'].includes(kind)||!client?.id||!rows.length||rows.length>10||
    !Number.isFinite(discount)||discount<0||discount>100||Number(discount.toFixed(2))!==discount)return
  const seen=new Set(),lines=[]
  let ht=0,tax=0
  for(const {selected:product,quantity,price,available,loading} of rows){
    if(!product?.id||loading||seen.has(String(product.id))||!Number.isFinite(quantity)||quantity<=0||
      Number(quantity.toFixed(3))!==quantity||!Number.isFinite(price)||price<0||Number(price.toFixed(2))!==price)return
    seen.add(String(product.id))
    if(kind==='invoice' && available!=null && quantity>available)return
    const vat=Number(product.taux_tva==null||product.taux_tva===''?18:product.taux_tva)
    if(!Number.isFinite(vat)||vat<0||vat>100)return
    const gross=price*quantity
    const net=Math.round(kind==='invoice'?gross*(1-discount/100):gross-gross*discount/100)
    ht+=net
    tax+=net*vat/100
    lines.push({product,quantity,price,discount})
  }
  if(!Number.isSafeInteger(ht)||!Number.isSafeInteger(Math.round(ht+tax)))return
  return {client_id:Number(client.id),client,lines,ht,tax,ttc:ht+tax}
}

export function populateCommercial(form,draft,add,select){
  form.client_id=draft.client_id
  const lines=draft.lines || [draft]
  lines.forEach((line,i)=>{
    if(i)add()
    select(i,line.product)
    const row=form.lignes[i]
    row.quantite=line.quantity
    if(line.price!=null)row.prix_unitaire_ht=line.price
    row.remise_pourcent=line.discount??0
  })
}
export function retainOptions(draft,clients,products){
  if(draft.client && !clients.some(c=>Number(c.id)===Number(draft.client.id)))clients.push(draft.client)
  for(const {product} of draft.lines || [draft]){
    if(!products.some(p=>Number(p.id)===Number(product.id)))products.push(product)
  }
}
export function confirmCommercial(kind,form,clients,total){
  const client=clients.find(c=>Number(c.id)===Number(form.client_id))
  const name=client?.nom || 'Client n° '+form.client_id
  const lines=form.lignes.map(l=>l.quantite+' × '+l.designation+' à '+l.prix_unitaire_ht+' HT · remise '+(l.remise_pourcent||0)+' %')
  return window.confirm(['SAYTU AI Agent · '+kind+' pour '+name,...lines,'Total TTC · '+total,'Confirmer l’enregistrement ?'].join('\n'))
}
