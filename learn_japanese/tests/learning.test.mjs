import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => server.close())
const { decks, directions, makeQuiz } = await server.ssrLoadModule('/src/utils/decks.ts')
const { newUser, record, parseStore, streak } = await server.ssrLoadModule('/src/utils/progress.ts')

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
