import { useRef } from 'react'
import type { Preferences, Profile, Store, Theme } from '../types/learning'
import { categories, decks, learned, names } from '../utils/decks'
import { exportStore, lengths, newUser, parseStore, playTone, streak, themes } from '../utils/progress'
import { Progress, Week } from './home'

// Summarize scores, card mastery and daily learning history.
export function Scoreboard({ user }: { user: Profile }) {
  const total = user.correctAnswers + user.incorrectAnswers
  const stats = [
    ['Total points', user.totalScore], ['Accuracy', (total ? Math.round(100*user.correctAnswers/total) : 0) + '%'],
    ['Correct', user.correctAnswers], ['Incorrect', user.incorrectAnswers],
    ['Current streak', streak(user)], ['Longest streak', user.longestStreak],
  ]
  return <section className="stack">
    <h1>Scoreboard</h1>
    <div className="panel scores">{stats.map(([label,value]) =>
      <div key={label}><h2>{value}</h2><small>{label}</small></div>)}</div>
    <Week user={user}/>
    <div className="grid reports">
      <section className="panel"><h2>Deck progress</h2>
        {categories.map(key => <div key={key} className={'line ' + key}>
          <div className="row">{names[key]} <small>{user.categoryScores[key]} pts</small></div>
          <Progress value={learned(user,key)} total={decks[key].length}/>
          <small>{learned(user,key)} / {decks[key].length} learned</small>
        </div>)}
      </section>
      <section className="panel"><h2>Recent quizzes</h2><small>{user.quizzes.length} completed</small>
        {user.quizzes.slice(0,6).map((q,i) => <div className="line row" key={i}>
          <span>{names[q.category]} <small>{q.date}</small></span>{q.correct} / {q.total}</div>)}
      </section>
    </div>
    <details className="panel"><summary>Activity history · {Object.keys(user.activity).length} days</summary>
      {Object.entries(user.activity).sort().reverse().map(([date,n]) =>
        <div className="line row" key={date}>{date}<small>{n} learning actions</small></div>)}
    </details>
  </section>
}

interface Props {
  user: Profile
  store: Store
  save: (next: Store) => void
  update: (next: Profile) => void
  profiles: () => void
}

const toggles = { romaji: 'Show romaji on flashcards', hints: 'Show reading hints in quizzes', sound: 'Sound effects' }

// Manage preferences, profile backups and progress resets.
export function Settings({ user, store, save, update, profiles }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const settings = user.settings

  // Change one preference on the current profile.
  function change(next: Partial<Preferences>) {
    update({ ...user, settings: { ...settings, ...next } })
    if (next.sound) playTone()
  }

  // Check the entire backup before confirming a replacement.
  async function restore(file?: File) {
    if (!file) return
    try {
      const next = parseStore(await file.text())
      if (confirm('Replace all local profiles with the ' + next.users.length + ' profiles in this backup?')) save(next)
    } catch {
      alert('Invalid progress file. Your local profiles are unchanged.')
    }
  }

  // Preserve the profile identity and settings when clearing progress.
  function reset() {
    if (confirm('Erase all scores, streaks and learning history for ' + user.username + '?')) {
      update({ ...newUser(user.username,user.id), settings })
    }
  }

  return <section className="narrow stack">
    <h1>Settings</h1>
    <div className="panel stack">
      <button className="row" onClick={profiles}>Switch profile <strong>{user.username} ›</strong></button>
      <label className="row">Theme<select value={settings.theme} onChange={e => change({theme:e.target.value as Theme})}>
        {themes.map(theme => <option key={theme} value={theme}>{theme[0].toUpperCase() + theme.slice(1)}</option>)}</select></label>
      {(Object.keys(toggles) as (keyof typeof toggles)[]).map(key =>
        <label key={key} className="row">{toggles[key]}
          <input type="checkbox" checked={settings[key]} onChange={e => change({[key]:e.target.checked})}/></label>)}
      <label className="row">Default quiz length<select value={settings.length} onChange={e => change({length:Number(e.target.value)})}>
        {lengths.map(n => <option key={n}>{n}</option>)}</select></label>
    </div>
    <div className="panel stack"><h2>Local progress</h2>
      <small>Profiles are saved on this browser. Backups include all profiles.</small>
      <div className="grid">
        <button className="secondary" onClick={() => input.current?.click()}>Import JSON</button>
        <button className="secondary" onClick={() => exportStore(store)}>Export JSON</button>
      </div>
      <input type="file" hidden ref={input} accept=".json,application/json"
        onChange={e => { void restore(e.target.files?.[0]); e.target.value = '' }}/>
      <button className="danger" onClick={reset}>Reset my progress</button>
    </div>
  </section>
}
