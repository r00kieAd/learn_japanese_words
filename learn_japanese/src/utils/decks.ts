import hiragana from '../../../data/hiragana.json'
import katakana from '../../../data/katakana.json'
import kanji from '../../../data/kanji.json'
import vocabulary from '../../../data/japanese_vocabulary.json'
import type { Category, Decks, Entry, Field, Profile, Question } from '../types/learning'

export const categories: Category[] = ['hiragana', 'katakana', 'kanji', 'vocabulary']
export const names = { hiragana: 'Hiragana', katakana: 'Katakana', kanji: 'Kanji', vocabulary: 'Vocabulary' }
export const symbols = { hiragana: 'あ', katakana: 'ア', kanji: '漢字', vocabulary: '言葉' }
export const filters = { all: 'All', basic: 'Basic characters', dakuten: 'Dakuten', handakuten: 'Handakuten', yoon: 'Yōon' }
export const labels = { japanese: 'Japanese', english: 'English', reading: 'Reading', romaji: 'Romaji' }

// Accept only complete entries and keep one copy of each card.
function readDeck(data: unknown, kana = false): Entry[] {
  if (!Array.isArray(data)) return []
  const seen = new Set<string>()
  const fields = ['japanese', 'reading', 'romaji', kana ? 'type' : 'english']
  return data.filter(row => {
    if (!row || !fields.every(key => typeof row[key] === 'string' && row[key].trim())) return false
    if (seen.has(row.japanese)) return false
    seen.add(row.japanese)
    return true
  })
}

export const decks = {
  hiragana: readDeck(hiragana, true), katakana: readDeck(katakana, true),
  kanji: readDeck(kanji), vocabulary: readDeck(vocabulary),
}

// Offer directions that have answers in this dataset.
export function directions(category: Category): [Field, Field][] {
  if (category === 'hiragana' || category === 'katakana') return [['japanese','romaji'], ['romaji','japanese']]
  const pairs: [Field, Field][] = [['japanese','english'], ['english','japanese']]
  if (category === 'kanji') pairs.push(['japanese','reading'])
  return pairs
}

// Keep identical words in different decks independent.
export function cardKey(category: Category, card: Entry) {
  return category + ':' + card.japanese
}

// Count only cards still present in the source.
export function learned(user: Profile, category: Category, decks: Decks) {
  return decks[category].filter(card => user.marks[cardKey(category, card)] === 'learned').length
}

// Shuffle without mutating the original deck.
export function shuffle<T>(items: T[]) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// Read the selected field across all entry shapes.
function value(card: Entry, field: Field) {
  return field === 'english' ? ('english' in card ? card.english : '') : card[field]
}

// Group equivalent prompts so alternate valid answers never become distractors.
export function makeQuiz(cards: Entry[], [from, to]: [Field, Field], length: number): Question[] {
  const groups = new Map<string, Set<string>>()
  const choices = new Map<string, Entry>()
  for (const card of shuffle(cards)) {
    const prompt = value(card, from)
    const answer = value(card, to)
    if (!groups.has(prompt)) groups.set(prompt, new Set())
    groups.get(prompt)?.add(answer)
    choices.set(answer, card)
  }
  const questions: Question[] = []
  // Defer repeated correct answers until all distinct ones are exhausted.
  const unique = new Map<string, Set<string>>()
  const repeats = new Map<string, Set<string>>()
  const answers = new Set<string>()
  for (const [prompt, valid] of groups) {
    const answer = [...valid][0]
    const target = answers.has(answer) ? repeats : unique
    target.set(prompt, valid)
    answers.add(answer)
  }
  const prompts = [...unique, ...repeats].slice(0, length)
  const reserved = new Set(prompts.map(([,valid]) => [...valid][0]))
  const used = new Set<string>()
  for (const [prompt, valid] of prompts) {
    const correct = [...valid][0]
    // Prefer unused distractors, reusing choices only for small decks.
    const pool = shuffle([...choices.keys()].filter(text => !valid.has(text)))
    const fresh = pool.filter(text => !reserved.has(text) && !used.has(text))
    const others = [...new Set([...fresh, ...pool])].slice(0, 3)
    others.forEach(text => used.add(text))
    if (others.length < 3) continue
    const options = shuffle([correct, ...others]).map(text => ({
      text, hint: to === 'japanese' && /[\p{Script=Han}\p{Script=Katakana}]/u.test(text)
        ? choices.get(text)?.reading : undefined,
    }))
    const card = cards.find(item => value(item, from) === prompt && value(item, to) === correct)!
    questions.push({ card, prompt, correct, options })

  }
  return questions
}
