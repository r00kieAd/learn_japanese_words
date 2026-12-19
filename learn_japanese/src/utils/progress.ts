import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import seed from '../../../data/score.json'
import type { Category, Profile, Review, Store } from '../types/learning'
import { cardKey, categories } from './decks'
import { downloadJson } from './deck_files'
import { checkObject, checkText } from './json_validation'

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

// Require whole, nonnegative counters and identify the field that failed.
function checkCount(value: unknown, path: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw Error(path + ' must be a nonnegative integer.')
  }
}

// Reject impossible dates as well as dates in the wrong format.
function checkDate(value: unknown, path: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || !new Date(value).toISOString().startsWith(value)) {
    throw Error(path + ' must be a valid YYYY-MM-DD date.')
  }
}

const counters = ['totalScore', 'currentStreak', 'longestStreak', 'correctAnswers', 'incorrectAnswers']
const scoreFields = ['id', 'username', ...counters, 'lastActiveDate', 'categoryScores']
const profileFields = [...scoreFields, 'settings', 'marks', 'activity', 'quizzes']

// Check the complete profile, including each nested record, before applying it.
function checkProfile(user: unknown, path: string): asserts user is Profile {
  checkObject(user, path, profileFields)
  checkText(user.id, path + '.id')
  checkText(user.username, path + '.username')
  for (const key of counters) checkCount(user[key], path + '.' + key)
  if (user.lastActiveDate !== null) checkDate(user.lastActiveDate, path + '.lastActiveDate')

  const { categoryScores, settings, marks, activity, quizzes } = user
  checkObject(categoryScores, path + '.categoryScores', categories)
  for (const key of categories) checkCount(categoryScores[key], path + '.categoryScores.' + key)

  checkObject(settings, path + '.settings', ['theme', 'length', 'sound', 'romaji', 'hints'])
  if (settings.theme === 'light') settings.theme = 'day'
  if (settings.theme === 'dark') settings.theme = 'night'
  if (settings.theme === 'system') settings.theme = preferredTheme()
  if (!themes.some(theme => theme === settings.theme)) throw Error(path + '.settings.theme is invalid.')
  if (!lengths.some(n => n === settings.length)) throw Error(path + '.settings.length must be 10, 20 or 30.')
  for (const key of ['sound', 'romaji', 'hints']) {
    if (typeof settings[key] !== 'boolean') throw Error(path + '.settings.' + key + ' must be true or false.')
  }

  checkObject(marks, path + '.marks')
  for (const [key, mark] of Object.entries(marks)) {
    const separator = key.indexOf(':')
    if (separator < 1 || !categories.some(c => c === key.slice(0, separator)) || !key.slice(separator + 1).trim()) {
      throw Error(path + '.marks contains an invalid card key: ' + key + '.')
    }
    if (mark !== 'learned' && mark !== 'revision') throw Error(path + '.marks.' + key + ' has an invalid status.')
  }

  checkObject(activity, path + '.activity')
  for (const [date, actions] of Object.entries(activity)) {
    checkDate(date, path + '.activity key ' + date)
    checkCount(actions, path + '.activity.' + date)
  }

  if (!Array.isArray(quizzes)) throw Error(path + '.quizzes must be an array.')
  quizzes.forEach((quiz: unknown, index) => {
    const result = path + '.quizzes[' + index + ']'
    const fields = ['date', 'category', 'correct', 'total']
    checkObject(quiz, result)
    // Older backups only contain multiple-choice results.
    if (Object.hasOwn(quiz, 'mode')) {
      fields.push('mode')
      if (quiz.mode !== 'quiz' && quiz.mode !== 'speaking' && quiz.mode !== 'typing') {
        throw Error(result + '.mode is invalid.')
      }
    }
    checkObject(quiz, result, fields)
    checkDate(quiz.date, result + '.date')
    if (!categories.some(c => c === quiz.category)) throw Error(result + '.category is invalid.')
    checkCount(quiz.correct, result + '.correct')
    checkCount(quiz.total, result + '.total')
    if (!quiz.total || quiz.correct > quiz.total) throw Error(result + ' has invalid answer counts.')
  })
}

// Accept only a complete backup or the exact score.json seed structure.
export function parseStore(raw: string): Store {
  const data: unknown = JSON.parse(raw)
  checkObject(data, 'Progress')
  const isSeed = !Object.hasOwn(data, 'active')
  checkObject(data, 'Progress', isSeed ? ['users'] : ['users', 'active'])
  if (!Array.isArray(data.users) || !data.users.length) throw Error('Progress.users must be a nonempty array.')
  const ids = new Set<string>()
  const users = data.users.map((row: unknown, index) => {
    const path = 'users[' + index + ']'
    if (isSeed) {
      checkObject(row, path, scoreFields)
      row = { ...newUser('', ''), ...row }
    }
    checkProfile(row, path)
    if (ids.has(row.id)) throw Error(path + '.id duplicates another profile ID.')
    ids.add(row.id)
    return row
  })
  const active = isSeed ? users[0].id : data.active
  checkText(active, 'Progress.active')
  if (!ids.has(active)) throw Error('Progress.active must match a profile ID.')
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
  downloadJson('kotoba-' + day() + '.json', store)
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
