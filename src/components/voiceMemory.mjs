export function validAlias(value){
  if(typeof value!=='string')return false
  const s=value.trim()
  return s.length>=2 && s.length<=70 && /\p{L}/u.test(s) &&
    /^[\p{L}\p{M}\d .’'-]+$/u.test(s) && !/(?:\d[ .-]*){6}/.test(s)
}

// Re-read the permitted catalogue. Never substitute a different row on a close match.
export async function aliasOptions(api,scope,entry){
  const id=entry.target
  if(!id)return []
  const search=entry.code||entry.name
  if(scope==='invoices'){
    const {data}=await api.get('/factures',{params:{client_id:id,source:'facturation',quick:'impayees',per_page:30}})
    return data.data.filter(f=>String(f.client_id)===String(id))
  }
  const url=scope==='sale'?'/caisse/produits':scope==='client'?'/clients':'/produits'
  const {data}=await api.get(url,{params:{search,...(scope==='product'?{actifs_seulement:1}:{})}})
  return (scope==='sale'?data:data.data).filter(r=>String(r.id)===String(id))
}
