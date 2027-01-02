// Only interrupt a turn. Never reconstruct an order or an approval.
export function unclearSpeech(raw) {
  const q=raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    .replace(/[^a-z0-9]+/g,' ').trim()
  if (!q || /\b(?:sous titres? (?:realises|par)|merci d avoir regarde cette video)\b/.test(q)) return true
  if (/\b([a-z]{2,}(?: [a-z]{2,}){0,2})(?: \1){2,}\b/.test(q)) return true
  return /\b(?:parverre|parvert|parvers|par verre|par oeuvre|par week)$/.test(q) &&
    !/\b(?:comment|pourquoi|quel|quelle|combien)\b/.test(q)
}
// Show an editable alternative without inventing a missing quantity.
export function saleSuggestion(text) {
  const match=text.trim().match(/^(?:van\s+([1-9]\d{0,3})|vendu)\s+([\p{L} -]{3,50},? ?(?:[A-Z]?\d{3,5})?)\s+par (wave|orange money|free money|espèces)[.!]?$/iu)
  if (!match || /\b(?:pas|puis|sauf|annule|confirme|valide|et|ou)\b/i.test(match[2])) return ''
  if (!match[1] && !/^[\p{L}]{3,}(?:[ -](?:[a-z]-?)?\d{3,5})?$/iu.test(match[2])) return ''
  return 'Vends '+(match[1]?match[1]+' ':'')+match[2]+' par '+match[3]
}
export const repeatHint='Dictée incertaine. Corrigez le texte ou effacez-le et répétez « Vente en caisse de deux micros E trois cents par Wave ».'
