import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import seed from '../../../data/score.json'
import type { Category, Profile, Review, Store } from '../types/learning'
import { cardKey, categories } from './decks'

const storageKey = 'kotoba.progress.v1'
export const lengths = [10, 20, 30]
export const themes = ['day', 'dusk', 'night'] as const

// Match the device appearance for new and legacy System profiles.
function preferredTheme() {
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'night' : 'day'
}

// Build local calendar keys without converting midnight to UTC.
export function day(offset = 0, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}

// Show zero immediately after a full missed day.
export function streak(user: Profile, now = new Date()) {
  return user.lastActiveDate === day(0, now) || user.lastActiveDate === day(-1, now)
    ? user.currentStreak : 0
}

// Create independent progress for a new learner.
export function newUser(username: string, id: string = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')): Profile {
  return {
    id, username, totalScore: 0, currentStreak: 0, longestStreak: 0, lastActiveDate: null,
    correctAnswers: 0, incorrectAnswers: 0,
    categoryScores: { hiragana: 0, katakana: 0, kanji: 0, vocabulary: 0 },
    activity: {}, marks: {}, quizzes: [],
    settings: { theme: preferredTheme(), hints: true, romaji: true, sound: false, length: 10 },
  }
}

// Apply a review and any final quiz result in a single update.
export function record(user: Profile, category: Category, review: Review, now = new Date()): Profile {
  const date = day(0, now)
  const currentStreak = streak(user, now) + Number(user.lastActiveDate !== date)
  const points = review.correct ? 10 : 0
  const mark = review.mark ?? (review.correct === undefined ? undefined : review.correct ? 'learned' : 'revision')
  return {
    ...user, currentStreak, longestStreak: Math.max(user.longestStreak, currentStreak),
    lastActiveDate: date, activity: { ...user.activity, [date]: (user.activity[date] ?? 0) + 1 },
    marks: mark ? { ...user.marks, [cardKey(category, review.card)]: mark } : user.marks,
    totalScore: user.totalScore + points,
    categoryScores: { ...user.categoryScores, [category]: user.categoryScores[category] + points },
    correctAnswers: user.correctAnswers + Number(review.correct === true),
    incorrectAnswers: user.incorrectAnswers + Number(review.correct === false),
    quizzes: review.result ? [review.result, ...user.quizzes] : user.quizzes,
  }
}

// Check object shapes before reading untrusted progress files.
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Reject negative, fractional and missing counters.
function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

// Require calendar dates in the same format used by activity tracking.
function dateKey(value: unknown) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
}

// Validate profiles before replacing any local data.
function validProfile(user: unknown): user is Profile {
  if (!object(user)) return false
  const { settings, categoryScores, marks, activity, quizzes } = user
  return typeof user.id === 'string' && !!user.id && typeof user.username === 'string' && !!user.username.trim() &&
    [user.totalScore, user.currentStreak, user.longestStreak, user.correctAnswers, user.incorrectAnswers].every(count) &&
    (user.lastActiveDate === null || dateKey(user.lastActiveDate)) &&
    object(categoryScores) && categories.every(key => count(categoryScores[key])) &&
    object(settings) && themes.some(theme => theme === settings.theme) && lengths.some(n => n === settings.length) &&
    [settings.sound, settings.romaji, settings.hints].every(v => typeof v === 'boolean') &&
    object(marks) && Object.values(marks).every(v => v === 'learned' || v === 'revision') &&
    object(activity) && Object.entries(activity).every(([date,n]) => dateKey(date) && count(n)) &&
    Array.isArray(quizzes) && quizzes.every(q => object(q) && dateKey(q.date) &&
      categories.some(key => key === q.category) && count(q.correct) && count(q.total) && q.total > 0 && q.correct <= q.total)
}

// Accept complete backups and the initial score file format.
export function parseStore(raw: string): Store {
  const data: unknown = JSON.parse(raw)
  if (!object(data) || !Array.isArray(data.users) || !data.users.length) throw Error('Missing profiles')
  const users = data.users.map(row => {
    const user = !('active' in data) && object(row) ? { ...newUser('', ''), ...row } : row
    if (object(user) && object(user.settings)) {
      const settings = user.settings
      if (settings.theme === 'light') settings.theme = 'day'
      if (settings.theme === 'dark') settings.theme = 'night'
      if (settings.theme === 'system') settings.theme = preferredTheme()
    }
    if (!validProfile(user)) throw Error('Invalid profile')
    return user
  })
  const active = data.active ?? users[0].id
  if (typeof active !== 'string' || !users.some(u => u.id === active) ||
    new Set(users.map(u => u.id)).size !== users.length) throw Error('Invalid profile IDs')
  return { users, active }
}

// Load the seed only when no usable browser backup exists.
function load() {
  try {
    const stored = localStorage.getItem(storageKey)
    return { store: parseStore(stored ?? JSON.stringify(seed)), warning: '' }
  } catch {
    return { store: { users: [newUser('Learner','user_001')], active: 'user_001' },
      warning: 'Progress could not be loaded. Export a backup before leaving.' }
  }
}

// Save changes together so profile switches and scores stay consistent.
export function useProgress() {
  const [{ store, warning }, setState] = useState(load)
  const [, refresh] = useState(() => day())
  useEffect(() => {
    const timer = window.setInterval(() => refresh(day()), 30000)
    return () => clearInterval(timer)
  }, [])

  // Keep the current session usable if storage is blocked or full.
  function save(next: Store) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setState({ store: next, warning: '' })
    } catch {
      setState({ store: next, warning: 'Browser storage unavailable. Export progress before leaving.' })
    }
  }

  // Replace just the selected profile.
  function update(profile: Profile) {
    const next = { ...store, users: store.users.map(u => u.id === profile.id ? profile : u) }
    if (profile.settings.theme !== user.settings.theme && document.startViewTransition &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(() => flushSync(() => save(next)))
    } else {
      save(next)
    }
  }

  const user = store.users.find(u => u.id === store.active) ?? store.users[0]
  return { store, user, warning, save, update }
}

// Download a portable snapshot of all profiles.
export function exportStore(store: Store) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' }))
  link.download = 'kotoba-' + day() + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Play a short local tone after a user action.
export function playTone(positive = true) {
  try {
    const audio = new AudioContext()
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.frequency.value = positive ? 740 : 220
    gain.gain.value = 0.08
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.onended = () => void audio.close()
    oscillator.start()
    oscillator.stop(audio.currentTime + 0.17)
  } catch {
    // Audio support is optional.
  }
}
