import { useState } from 'react'
import type { Category, Decks, Profile, Session } from '../types/learning'
import { cardKey, directions, filters, labels, makeQuiz, names } from '../utils/decks'
import { lengths } from '../utils/progress'
import { Icon } from './home'

interface Props {
  decks: Decks
  category: Category
  categories: Category[]
  user: Profile
  choose: (category: Category) => void
  start: (session: Session) => void
}

// Configure either a review deck or a scored quiz.
export function ModeSelection({ category, categories, decks, user, choose, start }: Props) {
  const [filter,setFilter] = useState('all')
  const [revision,setRevision] = useState(false)
  const [quiz,setQuiz] = useState(false)
  const [length,setLength] = useState(user.settings.length)
  const [index,setIndex] = useState(0)
  const [error,setError] = useState('')
  const pairs = directions(category)
  const cards = decks[category].filter(card =>
    (filter === 'all' || ('type' in card && card.type === filter)) &&
    (!revision || user.marks[cardKey(category,card)] === 'revision'))
  const kana = category === 'hiragana' || category === 'katakana'

  // Build a fresh randomized quiz only when requested.
  function begin() {
    const questions = quiz ? makeQuiz(cards, pairs[index], length) : undefined
    if (questions && !questions.length) {
      setError('Choose a wider selection for four distinct answers.')
      return
    }
    start({ category, cards, questions, direction: labels[pairs[index][1]] })
  }

  return <section className="narrow stack">
    <h1>Practice</h1>
    <div className="panel stack" onChange={() => setError('')}>
      <div className="grid">
        <label>Deck<select value={category} onChange={e => choose(e.target.value as Category)}>
          {categories.map(key => <option key={key} value={key}>{names[key]}</option>)}</select></label>
        {kana && <label>Characters<select value={filter} onChange={e => setFilter(e.target.value)}>
          {Object.entries(filters).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
      </div>
      <label className="row">Revision only<input type="checkbox" checked={revision} onChange={e => setRevision(e.target.checked)}/></label>
      <div className="grid">
        <button className="mode" aria-pressed={!quiz} onClick={() => { setQuiz(false); setError('') }}>
          <Icon name="practice"/>Flashcards<small>Review at your pace</small></button>
        <button className="mode" aria-pressed={quiz} onClick={() => setQuiz(true)}>
          <Icon name="scoreboard"/>Quiz<small>10 pts per correct answer</small></button>
      </div>
      {quiz && <>
        <label>Question type<select value={index} onChange={e => setIndex(Number(e.target.value))}>
          {pairs.map(([from,to],i) => <option key={i} value={i}>{kana && from === 'japanese' ? names[category] : labels[from]} → {kana && to === 'japanese' ? names[category] : labels[to]}</option>)}
        </select></label>
        <label>Quiz length<select value={length} onChange={e => setLength(Number(e.target.value))}>
          {lengths.map(n => <option key={n} value={n}>Up to {n} questions</option>)}</select></label>
      </>}
      <small role="status">{!cards.length ? 'No cards in this selection.' : quiz && cards.length < 4
        ? 'Select at least four cards for a quiz.' : error || cards.length + ' cards available'}</small>
      <button className="primary" disabled={cards.length < (quiz ? 4 : 1)} onClick={begin}>
        {quiz ? 'Start quiz' : 'Start flashcards'}</button>
    </div>
  </section>
}
