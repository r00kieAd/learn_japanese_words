import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => server.close())
const { decks, directions, makeQuiz, learned } = await server.ssrLoadModule('/src/utils/decks.ts')
const { parseDeck, loadDeck } = await server.ssrLoadModule('/src/utils/deck_files.ts')
const { newUser, record, parseStore, streak } = await server.ssrLoadModule('/src/utils/progress.ts')
const { greeting } = await server.ssrLoadModule('/src/utils/greeting.ts')

const { matchesSpeech, matchesTyping } = await server.ssrLoadModule('/src/utils/exercises.ts')

// Check script differences and keyboard normalization across all four decks.
test('typing requires the displayed Japanese spelling', () => {
  for (const cards of Object.values(decks)) {
    for (const card of cards) {
      assert.ok(matchesTyping(card, card.japanese.normalize('NFD')))
      assert.equal(matchesTyping(card, card.japanese + 'あ'), false)
    }
  }
  assert.ok(matchesTyping({ japanese: 'ガ' }, ' ｶﾞ '))
  assert.equal(matchesTyping({ japanese: 'ガ' }, 'が'), false)
  assert.equal(matchesTyping({ japanese: '山' }, 'やま'), false)
})

// A whole recognized phrase can use either script or the exact written form.
test('speech recognizes kana, kanji and punctuation without substring matches', () => {
  for (const cards of Object.values(decks)) {
    for (const card of cards) {
      assert.ok(matchesSpeech(card, card.japanese))
      assert.ok(matchesSpeech(card, card.reading + '。'))
    }
  }
  const card = { japanese: '山', reading: 'やま' }
  assert.ok(matchesSpeech(card, 'ヤ マ。'))
  for (const heard of ['', '。', 'や', 'おやま', '川']) assert.equal(matchesSpeech(card, heard), false)
})

// Preserve previous quiz records while recording each scored mode independently.
test('exercise results update points, accuracy, streaks and backup history', () => {
  const card = decks.kanji[0]
  let user = newUser('Test')
  const result = { category: 'kanji', date: '2026-01-01', correct: 1, total: 1 }
  user.quizzes.push(result)
  for (const mode of ['typing','speaking','quiz']) {
    user = record(user, 'kanji', { card, correct: true, result: { ...result, mode } })
    user = record(user, 'kanji', { card, correct: false })
  }
  assert.equal(user.totalScore, 30)
  assert.equal(user.categoryScores.kanji, 30)
  assert.equal(user.correctAnswers, 3)
  assert.equal(user.incorrectAnswers, 3)
  assert.equal(user.currentStreak, 1)
  const store = { users: [user], active: user.id }
  assert.deepEqual(parseStore(JSON.stringify(store)), store)
  user.quizzes[0].mode = 'unknown'
  assert.throws(() => parseStore(JSON.stringify(store)), /mode/)
})

// A bad row anywhere must reject the entire file, even after valid cards.
test('strict deck schemas and field types', () => {
  for (const category of ['kanji', 'vocabulary']) {
    const [first, second] = decks[category]
    for (const field of Object.keys(second)) {
      for (const value of [null, false, 5, [], {}, undefined, ' ']) {
        assert.throws(() => parseDeck(JSON.stringify([first, { ...second, [field]: value }]), category),
          new RegExp('Card 2.*' + field))
      }
    }
    for (const extra of [{ type: 'basic' }, { englishMeaning: 'word' }, { reading: 'abc' }, { romaji: 'あ' }]) {
      assert.throws(() => parseDeck(JSON.stringify([first, { ...second, ...extra }]), category), /Card 2/)
    }
  }
})

// Distinguish the supported initial scores from incomplete profile backups.
test('strict progress schemas and nested records', () => {
  const seed = readFileSync(new URL('../../data/score.json', import.meta.url), 'utf8')
  assert.equal(parseStore(seed).active, JSON.parse(seed).users[0].id)
  const user = newUser('A')
  const other = newUser('B')
  const backup = { active: user.id, users: [user] }
  for (const invalid of [
    { users: [{ id: 'test', username: 'Test' }] }, { users: [user] },
    { ...backup, active: null }, { ...backup, extra: true }, { ...backup, users: [user, user] },
  ]) assert.throws(() => parseStore(JSON.stringify(invalid)))
  for (const invalid of [
    { totalScore: '10' }, { settings: { ...other.settings, hints: 1 } },
    { settings: { ...other.settings, length: '10' } }, { marks: { unknown: 'learned' } },
    { categoryScores: { ...other.categoryScores, extra: 0 } }, { activity: { '2026-02-30': 1 } },
    { quizzes: [{ date: '2026-01-01', category: 'kanji', total: 10, correct: 11 }] },
    { quizzes: [{ date: '2026-01-01', category: 'kanji', total: 10, correct: 5, extra: true }] },
  ]) {
    const raw = JSON.stringify({ ...backup, users: [user, { ...other, ...invalid }] })
    assert.throws(() => parseStore(raw), /users\[1\]/)
  }
})

// Check both real deck formats and reject invalid or mismatched files.
test('vocabulary and kanji JSON round trips', () => {
  for (const category of ['vocabulary', 'kanji']) {
    const cards = decks[category]
    assert.deepEqual(parseDeck(JSON.stringify(cards), category), cards)
    const other = category === 'kanji' ? 'vocabulary' : 'kanji'
    assert.throws(() => parseDeck(JSON.stringify(cards), other))
    for (const invalid of [[], {}, [null], [cards[0], cards[0]], [cards[0], { ...cards[1], reading: ' ' }]]) {
      assert.throws(() => parseDeck(JSON.stringify(invalid), category))
    }
    assert.throws(() => parseDeck('{', category))
  }
})

// Simulate a reload with one saved deck and one damaged storage entry.
test('saved decks load independently for quizzes and existing card marks', t => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else delete globalThis.localStorage
  })
  const cards = decks.vocabulary.slice(0, 5)
  const files = new Map([['kotoba.vocabulary.v1', JSON.stringify(cards)], ['kotoba.kanji.v1', '{']])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => files.get(key) ?? null,
  } })
  const vocabulary = loadDeck('vocabulary')
  assert.deepEqual(vocabulary, cards)
  assert.equal(loadDeck('kanji'), decks.kanji)
  assert.equal(makeQuiz(vocabulary, ['japanese', 'english'], 10).length, cards.length)
  const user = record(newUser('A'), 'vocabulary', { card: cards[0], correct: true })
  assert.equal(learned(user, 'vocabulary', { ...decks, vocabulary }), 1)
  files.clear()
  assert.equal(loadDeck('vocabulary'), decks.vocabulary)
})

// Check both sides of each greeting boundary, including midnight.
test('Japanese greetings and romaji follow local time', () => {
  for (const hour of [5, 11]) assert.deepEqual(greeting(hour), { japanese: 'おはよう', romaji: 'Ohayou' })
  for (const hour of [12, 16]) assert.deepEqual(greeting(hour), { japanese: 'こんにちは', romaji: 'Konnichiwa' })
  for (const hour of [17, 20, 21, 23, 0, 4]) assert.deepEqual(greeting(hour), { japanese: 'こんばんは', romaji: 'Konbanwa' })
})

// Exercise every direction using the actual JSON data.
test('quiz choices are distinct and alternate readings cannot be marked wrong', () => {
  for (const [category, cards] of Object.entries(decks)) {
    for (const pair of directions(category)) {
      const [from, to] = pair
      for (const length of [10, 20, 30]) {
        const quiz = makeQuiz(cards, pair, length)
        assert.equal(quiz.length, length)
        assert.equal(new Set(quiz.map(q => q.prompt)).size, length)
        for (const q of quiz) {
          assert.equal(q.card[to], q.correct)
          assert.equal(new Set(q.options.map(o => o.text)).size, 4)
          const valid = cards.filter(c => c[from] === q.prompt).map(c => c[to])
          assert.equal(q.options.filter(o => valid.includes(o.text)).length, 1)
        }
      }
    }
  }
})

// Cover short decks, missing content and unique choices when the pool permits.
test('session limits and option reuse', () => {
  const pair = directions('katakana')[0]
  const cards = decks.katakana
  assert.equal(makeQuiz([], pair, 10).length, 0)
  assert.equal(makeQuiz(cards.slice(0,3), pair, 10).length, 0)
  assert.equal(makeQuiz(cards.filter(c => c.type === 'handakuten'), pair, 30).length, 5)
  const options = makeQuiz(cards, pair, 20).flatMap(q => q.options.map(o => o.text))
  assert.equal(new Set(options).size, 80)
})

// Check local midnight, consecutive dates, missed days and points.
test('streaks and scores', () => {
  const card = decks.hiragana[0]
  const first = new Date(2026,11,31,23,59)
  const second = new Date(2027,0,1,0,1)
  const fourth = new Date(2027,0,3)
  let user = record(newUser('Learner'), 'hiragana', {card}, first)
  assert.equal(user.totalScore, 0)
  user = record(user, 'hiragana', {card,correct:true}, first)
  assert.equal(user.currentStreak, 1)
  assert.equal(user.totalScore, 10)
  user = record(user, 'hiragana', {card,correct:false}, second)
  assert.equal(user.currentStreak, 2)
  assert.equal(user.categoryScores.hiragana, 10)
  assert.equal(streak(user, fourth), 0)
  user = record(user, 'hiragana', {card}, fourth)
  assert.equal(user.longestStreak, 2)
  assert.equal(user.currentStreak, 1)
  assert.deepEqual(user.activity, {'2026-12-31':2,'2027-01-01':1,'2027-01-03':1})
})

// Verify backup validation and multi-profile round trips.
test('profile backups', () => {
  const users = [newUser('A'),newUser('B')]
  const store = { users, active: users[1].id }
  assert.deepEqual(parseStore(JSON.stringify(store)),store)
  assert.throws(() => parseStore('{"users":[]}'))
  assert.throws(() => parseStore('{"users":[{"username":"A","id":"a","marks":null}]}'))
})

// Preserve existing scores when upgrading older theme preferences.
test('theme migration and dusk backups', () => {
  for (const [theme, expected] of [['light','day'], ['dark','night'], ['system','day'], ['dusk','dusk']]) {
    const user = newUser('A')
    user.settings.theme = theme
    user.totalScore = 40
    const backup = JSON.stringify({ users: [user], active: user.id })
    const restored = parseStore(backup).users[0]
    assert.equal(restored.settings.theme, expected)
    assert.equal(restored.totalScore, 40)
  }
})
