import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answer } from '../src/components/saytuAi.mjs'

const data = { late: 2, open: 8, blocked: 1, quotes: 3, prospects: 14 }
test('les priorités distinguent les retards des blocages', () => {
  const { text } = answer('Mes priorités', data)
  assert.match(text, /En retard · 2/)
  assert.match(text, /bloquées · 1/)
})
test('le résumé respecte la disponibilité des devis', () => {
  assert.match(answer('Résumé', data).text, /envoyé · 3/)
  assert.doesNotMatch(answer('Résumé', {...data, quotes: null}).text, /Devis/)
})
test('les questions locales retournent les chiffres du serveur', () => {
  assert.match(answer('Combien de prospects ?', data).text, /14/)
  assert.match(answer('Mes tâches en retard', data).text, /retard · 2/)
  assert.match(answer('Combien de ventes ?', data).text, /raccourci/)
})
test('les relances restent des brouillons à compléter', () => {
  assert.match(answer('Préparer une relance de devis', data).draft, /devis \[référence\]/)
  assert.match(answer('Rédige une relance de paiement', data).draft, /facture \[référence\]/)
})

test('les sujets Gemini utilisent seulement les codes prévus', () => {
  assert.equal(answer('Préparer une relance de devis pour Alice', data).topic, 'devis')
  assert.equal(answer('Brouillon de relance de paiement pour Bob', data).topic, 'paiement')
  assert.equal(answer('Résumé', data).topic, undefined)
})
