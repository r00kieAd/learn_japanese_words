export type Category = 'hiragana' | 'katakana' | 'kanji' | 'vocabulary'
export type Mark = 'learned' | 'revision'
export type Theme = 'day' | 'dusk' | 'night'

interface BaseEntry {
  japanese: string
  reading: string
  romaji: string
}
export interface Kana extends BaseEntry { type: string }
export interface Vocabulary extends BaseEntry { english: string }
export interface Kanji extends Vocabulary { source: string }
export type Entry = Kana | Kanji | Vocabulary
export type Decks = Record<Category, Entry[]>
export type EditableDeck = 'vocabulary' | 'kanji'
export type Field = keyof BaseEntry | 'english'

export interface Choice { text: string; hint?: string }
export interface Question {
  card: Entry; prompt: string
  correct: string
  options: Choice[]
}
export interface Preferences {
  theme: Theme
  romaji: boolean
  hints: boolean
  sound: boolean
  length: number
}
export type PracticeMode = 'flashcards' | 'quiz' | 'speaking' | 'typing'

export interface Result {
  mode?: Exclude<PracticeMode, 'flashcards'>
  date: string
  category: Category
  correct: number
  total: number
}
export interface Profile {
  id: string
  username: string
  totalScore: number
  currentStreak: number
  longestStreak: number
  lastActiveDate: string | null
  correctAnswers: number
  incorrectAnswers: number
  categoryScores: Record<Category, number>
  marks: Record<string, Mark>
  activity: Record<string, number>
  quizzes: Result[]
  settings: Preferences
}
export interface Store { users: Profile[]; active: string }
export interface Session {
  mode: PracticeMode
  category: Category
  cards: Entry[]
  questions?: Question[]
  direction: string
}
export interface Review {
  card: Entry
  mark?: Mark
  correct?: boolean
  result?: Result
}
