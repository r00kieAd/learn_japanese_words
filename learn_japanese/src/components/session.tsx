import { useEffect, useState } from 'react'
import type { Mark, Profile, Review, Session } from '../types/learning'
import { cardKey, names, shuffle } from '../utils/decks'
import { day, playTone } from '../utils/progress'
import { Icon, Progress } from './home'

interface Props {
  session: Session
  user: Profile
  review: (event: Review) => void
  exit: () => void
}

// Review one card with touch, mouse or keyboard.
export function Flashcards({ session, user, review, exit }: Props) {
  const [cards,setCards] = useState(session.cards)
  const [index,setIndex] = useState(0)
  const [back,setBack] = useState(false)
  const card = cards[index]
  const status = user.marks[cardKey(session.category,card)]
  const { sound, romaji } = user.settings

  // Show the front whenever the position changes.
  function move(next: number) {
    if (next < 0 || next >= cards.length) return
    setIndex(next)
    setBack(false)
  }

  // Count a reveal as practice even if the learner skips grading.
  function flip() {
    if (!back) review({ card })
    if (sound) playTone()
    setBack(!back)
  }

  // Save the learner's assessment and advance when possible.
  function mark(value: Mark) {
    review({ card, mark: value })
    move(index + 1)
  }

  useEffect(() => {
    // Preserve native keyboard activation on focused buttons.
    function keyboard(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      if (event.key === 'ArrowLeft') move(index - 1)
      if (event.key === 'ArrowRight') move(index + 1)
      if (event.key.toLowerCase() === 'f' || (event.code === 'Space' && event.target === document.body)) {
        event.preventDefault()
        flip()
      }
    }
    window.addEventListener('keydown',keyboard)
    return () => window.removeEventListener('keydown',keyboard)
  })

  return <section className="narrow stack center">
    <div className="row"><button onClick={exit}>← Practice</button><strong>{names[session.category]}</strong>
      <small>{index+1} / {cards.length}</small></div>
    <button className="panel flash" onClick={flip}>
      {back ? <>
        <strong lang="ja">{card.reading}</strong>
        {romaji && <span>{card.romaji}</span>}
        {'english' in card && <span>{card.english}</span>}
      </> : <strong lang="ja">{card.japanese}</strong>}
      <small>Tap to flip {status && (status === 'learned' ? ' · Learned' : ' · Needs revision')}</small>
    </button>
    <div className="grid">
      <button className="secondary" onClick={() => mark('revision')}>Needs revision</button>
      <button className="primary" onClick={() => mark('learned')}>Learned</button>
    </div>
    <div className="row">
      <button disabled={!index} onClick={() => move(index-1)}>← Previous</button>
      <button onClick={() => { setCards(shuffle(cards)); move(0) }}>Shuffle</button>
      <button onClick={() => { setCards(session.cards); move(0) }}>Restart</button>
      {index+1 === cards.length ? <button onClick={exit}>Finish</button> :
        <button onClick={() => move(index+1)}>Next →</button>}
    </div>
    <small className="keys">← → to move · F to flip</small>
  </section>
}

// Apply Japanese typography to dynamic prompts, answers and feedback.
function language(text: string) {
  return /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(text) ? 'ja' : 'en'
}

// Lock each submission and persist points immediately.
export function Quiz({ session, user, review, exit }: Props) {
  const questions = session.questions!
  const [index,setIndex] = useState(0)
  const [answer,setAnswer] = useState('')
  const [score,setScore] = useState(0)
  const question = questions[index]
  const total = questions.length
  const last = index === total - 1

  // Finalize the session on the last answer even if results are skipped.
  function submit(text: string) {
    if (answer) return
    const correct = text === question.correct
    const next = score + Number(correct)
    setScore(next)
    setAnswer(text)
    if (user.settings.sound) playTone(correct)
    review({ card: question.card, correct,
      result: last ? { date: day(), category: session.category, correct: next, total } : undefined })
  }

  if (!question) return <section className="narrow panel stack center">
    <Icon name="scoreboard"/><h1>Quiz complete</h1>
    <h2>{score} of {total} correct · {Math.round(score/total*100)}%</h2>
    <p>{names[session.category]} · +{score*10} points</p>
    <button className="primary" onClick={exit}>Back to practice</button>
  </section>

  return <section className="narrow stack center">
    <div className="row"><button onClick={exit}>← Practice</button><strong>{names[session.category]}</strong>
      <small>{index+1} / {total}</small></div>
    <Progress value={index+Number(!!answer)} total={total}/>
    <div className="panel stack"><small>Choose the {session.direction.toLowerCase()} answer</small>
      <h1 className="prompt" lang={language(question.prompt)}>{question.prompt}</h1></div>
    <div className="grid">{question.options.map(({text,hint}) =>
      <button key={text} disabled={!!answer} onClick={() => submit(text)}
        className={'answer panel ' + (!answer ? '' : text === question.correct ? 'correct' : text === answer ? 'wrong' : '')}>
        <span lang={language(text)}>{text}</span>{hint && user.settings.hints && <small lang="ja">{hint}</small>}
      </button>)}</div>
    <strong role="status">{answer && (answer === question.correct ? 'Correct! +10 pts' : <>Correct answer <span lang={language(question.correct)}>{question.correct}</span></>)}</strong>
    <button className="primary" disabled={!answer} onClick={() => { setIndex(index+1); setAnswer('') }}>
      {last ? 'View results' : 'Next question'}</button>
  </section>
}
