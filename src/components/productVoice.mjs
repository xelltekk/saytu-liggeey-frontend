import { amount } from './commercialAgent.mjs'
import { suggestionsFor } from './agentEdits.mjs'

const clean = text => String(text ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim().replace(/\b([a-z]{1,2}) (\d+)\b/g,'$1$2')
const singular = word => word.replace(/eaux$/, 'eau').replace(/^([a-z]{4,})s$/, '$1')
const phonetic = word => singular(word).replace(/qu|ck|c(?=[aoulr])/g,'k').replace(/ph/g,'f').replace(/ier$/,'ie')
const models = text => clean(text).split(' ').filter(w=>/\d/.test(w))
export function compatibleModels(query, row) {
  const keys = [...models(row.libelle), ...models(row.reference)]
  return models(query).every(key=>keys.includes(key)) ||
    [row.libelle,row.reference].some(v=>clean(v)===clean(query))
}

// Only propose alternatives from this module's authorised catalogue. Never select them.
export async function productAlternatives(query, load, current) {
  const term = clean(query).replace(/\b(?:mi kros?|my kros?|mi cros?|mikros?|mycros?)\b/g,'micro')
    .replace(/\bmicros? (?:eux|euh) ?(?=\d{3}\b|(?:un|deux|trois|quatre|cinq|six|sept|huit|neuf) cents?\b)/g,'micro e ')
    .replace(/\be (\d{3})\b/g,'e$1')
    .replace(/\b(?:cla vie|cla vier|kla vie|klavie|clavie|klaviers?)\b/g,'clavier')
    .replace(/\b(?:imprimente|inprimante|impri mante)\b/g,'imprimante')
    .replace(/\b(?:ordi nateur|ordinater|ordis?)\b/g,'ordinateur')
    .replace(/\b([a-z]) ((?:(?:un|deux|trois|quatre|cinq|six|sept|huit|neuf) )?cents?(?: [a-z ]+)?)$/, (all,letter,words)=>{
      const n=amount(words)
      return Number.isSafeInteger(n)?letter+n:all
    })
  if (!current() || term.length < 4 || term.length > 70) return []
  const parts = term.split(' ')
  const words = parts.filter(w=>!/\d/.test(w))
  const codes = models(term)
  if (!words.some(w=>w.length>=4)) return []
  const normalized = parts.map(singular).join(' ')
  const anchor = codes[0] || words.find(w=>w.length>=4).slice(0,2).replace(/^k([laour])$/, 'c$1')
  const candidates = [...new Set([normalized,anchor])].filter(q=>q!==query.toLowerCase())
  for (const search of candidates) {
    if (!current()) return []
    const rows = await load(search)
    if (!current()) return []
    // A bare number can be a model with a dropped letter. Offer every
    // matching prefix as a choice, without changing explicit references.
    const incomplete = codes.length===1 && /^\d{3,5}$/.test(codes[0])
    const eligible = rows.filter(row=>compatibleModels(term,row) ||
      (incomplete && models(row.libelle).some(code=>/^[a-z]{1,2}\d+$/.test(code) && code.replace(/^[a-z]+/,'')===codes[0])))
    const matches = eligible.filter(row=>{
      const names = clean(row.libelle).split(' ').map(phonetic)
      return words.every(w=>names.includes(phonetic(w)))
    })
    if (matches.length) return matches.slice(0,6)
    if (search===anchor) {
      const name = words.join(' ')
      const labels=eligible.map(record=>({record,libelle:clean(record.libelle).split(' ').filter(w=>!/[0-9]/.test(w)).join(' ')}))
      return suggestionsFor(name,labels,true).map(x=>x.record)
    }
  }
  return []
}
