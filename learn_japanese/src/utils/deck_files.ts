import { useState } from 'react'
import type { EditableDeck, Vocabulary, Kanji } from '../types/learning'
import { decks as bundled } from './decks'
import { checkObject, checkText } from './json_validation'

export const filenames = { vocabulary: 'japanese_vocabulary.json', kanji: 'kanji.json' }
const keys = { vocabulary: 'kotoba.vocabulary.v1', kanji: 'kotoba.kanji.v1' }

// Validate the entire deck before allowing any replacement.
export function parseDeck(raw: string, category: EditableDeck): (Vocabulary | Kanji)[] {
  const rows: unknown = JSON.parse(raw)
  if (!Array.isArray(rows) || !rows.length) throw Error('Expected a nonempty JSON array.')
  const seen = new Set<string>()
  const fields = ['japanese', 'reading', 'romaji', 'english']
  if (category === 'kanji') fields.push('source')
  return rows.map((row: unknown, index) => {
    const label = 'Card ' + (index + 1)
    checkObject(row, label, fields)
    checkText(row.japanese, label + '.japanese')
    checkText(row.reading, label + '.reading')
    checkText(row.romaji, label + '.romaji')
    checkText(row.english, label + '.english')
    const japanese = row.japanese.trim()
    if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(japanese)) {
      throw Error(label + '.japanese must contain Japanese characters.')
    }
    if (!/\p{Script=Hiragana}/u.test(row.reading) || /[\p{Script=Han}\p{Script=Katakana}\p{Script=Latin}]/u.test(row.reading)) {
      throw Error(label + '.reading must use hiragana.')
    }
    if (!/\p{Script=Latin}/u.test(row.romaji) || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(row.romaji)) {
      throw Error(label + '.romaji must use Latin letters.')
    }
    if (seen.has(japanese)) throw Error(label + ' repeats an earlier Japanese spelling.')
    seen.add(japanese)
    const card = { japanese, reading: row.reading.trim(), romaji: row.romaji.trim(), english: row.english.trim() }
    if (category === 'vocabulary') return card
    checkText(row.source, label + '.source')
    if (!/\p{Script=Han}/u.test(japanese)) throw Error(label + '.japanese must contain kanji.')
    return { ...card, source: row.source.trim() }
  })
}

// Fall back independently so a damaged deck cannot block the other decks.
export function loadDeck(category: EditableDeck) {
  try {
    const raw = localStorage.getItem(keys[category])
    if (raw !== null) return parseDeck(raw, category)
  } catch {
    // Bundled cards remain available when browser storage is inaccessible.
  }
  return bundled[category]
}

// Persist the change before displaying it so a failed save leaves the deck intact.
export function useDecks() {
  const [decks, setDecks] = useState(() => ({
    ...bundled, vocabulary: loadDeck('vocabulary'), kanji: loadDeck('kanji'),
  }))

  // Omitting cards restores the original JSON for this category.
  function replaceDeck(category: EditableDeck, cards?: Vocabulary[]) {
    if (cards) localStorage.setItem(keys[category], JSON.stringify(cards))
    else localStorage.removeItem(keys[category])
    setDecks(current => ({ ...current, [category]: cards ?? bundled[category] }))
  }

  return { decks, replaceDeck }
}

// Download a JSON file and release the temporary URL after the click.
export function downloadJson(filename: string, data: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
