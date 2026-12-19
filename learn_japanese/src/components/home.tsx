import { useEffect, useRef, useState } from 'react'
import type { Category, Decks, Profile, Store } from '../types/learning'
import { categories, learned, names, symbols } from '../utils/decks'
import { day, newUser, streak } from '../utils/progress'
import { greeting } from '../utils/greeting'
import landscape from '../assets/fuji.svg'

const pages = ['Home', 'Practice', 'Scoreboard', 'Settings'] as const
export type Page = typeof pages[number]

// Load replaceable symbols from the public sprite.
export function Icon({ name }: { name: string }) {
  return <svg aria-hidden="true" className={'icon ' + name}><use href={'/icons.svg#' + name}/></svg>
}

// Use the same destinations on desktop and mobile.
export function Navbar({ page, navigate }: { page: Page; navigate: (page: Page) => void }) {
  return <nav aria-label="Main">{pages.map(key =>
    <button key={key} aria-current={key === page ? 'page' : undefined} onClick={() => navigate(key)}>
      <Icon name={key.toLowerCase()}/>{key}
    </button>)}</nav>
}

// Show mastery relative to the current dataset.
export function Progress({ value, total }: { value: number; total: number }) {
  const percent = total ? Math.round(value / total * 100) : 0
  return <div className="progress"><progress max={total || 1} value={value} aria-label="Progress"/>{percent}%</div>
}

// Display the current Monday through Sunday in local time.
export function Week({ user }: { user: Profile }) {
  const today = (new Date().getDay() + 6) % 7
  const dates = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((label,i) => ({
    label, active: !!user.activity[day(i - today)],
  }))
  return <section className="panel week">
    <div><h2>This week</h2><small>{dates.filter(d => d.active).length} of 7 days active</small></div>
    <div className="days">{dates.map(({label,active},i) =>
      <div key={label} aria-current={i === today ? 'date' : undefined} aria-label={label + (active ? ' active' : ' inactive')}>
        <span className={active ? 'active' : ''}>{active ? <Icon name="check"/> : null}</span>{label}
      </div>)}</div>
  </section>
}

// Present the learner summary and all four decks.
export function Home({ user, decks, choose, profiles }: {
  user: Profile
  decks: Decks
  choose: (key: Category) => void
  profiles: () => void
}) {
  const days = streak(user)
  const [hour, setHour] = useState(() => new Date().getHours())
  const { japanese, romaji } = greeting(hour)

  // Refresh at the next local hour and when returning to the tab.
  useEffect(() => {
    const now = new Date()
    const next = new Date(now)
    next.setHours(now.getHours() + 1, 0, 0, 0)
    const refresh = () => setHour(new Date().getHours())
    const timer = window.setTimeout(refresh, next.getTime() - now.getTime())
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [hour])

  return <>
    <section className="hero">
      <img className="landscape" src={landscape} alt=""/>
      <button className="profile" onClick={profiles} aria-label={japanese + ' (' + romaji + '). Switch profile, ' + user.username}>
        <img src="/avatar.svg" alt=""/>
        <span>
          <span className="greeting">
            <span lang="ja">{japanese}</span>
            <span lang="ja-Latn">{romaji}</span>
          </span>
          <strong>{user.username}<Icon name="down"/></strong>
        </span>
      </button>
      <div className="stats">
        <span><Icon name="flame"/>{days} day streak</span>
        <span><Icon name="star"/>{user.totalScore.toLocaleString()} pts</span>
      </div>
    </section>
    <div className="row heading"><h1>Choose a deck</h1><small><Icon name="practice"/>
      {categories.reduce((n,key) => n + decks[key].length,0)} cards</small></div>
    <div className="grid decks">{categories.map(key =>
      <button className={'panel deck ' + key} key={key} onClick={() => choose(key)}>
        <span className="symbol" lang="ja">{symbols[key]}</span>
        <div className="details">
          <div className="row"><h2>{names[key]}</h2><Icon name="right"/></div>
          <small>{decks[key].length} {key === 'vocabulary' ? 'words' : 'characters'}</small>
          <Progress value={learned(user,key,decks)} total={decks[key].length}/>
        </div>
      </button>)}</div>
    <Week user={user}/>
  </>
}

// Switch or create a browser-local profile in a keyboard-accessible dialog.
export function ProfilePicker({ store, close, select }: { store: Store; close: () => void; select: (store: Store) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name,setName] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  const duplicate = store.users.some(u => u.username.toLowerCase() === name.trim().toLowerCase())

  // Add a blank learner without changing other profiles.
  function create() {
    if (!name.trim() || duplicate) return
    const user = newUser(name.trim())
    select({ active: user.id, users: [...store.users, user] })
  }

  return <dialog ref={dialog} onCancel={close} aria-label="Profiles">
    <div className="row">
      <h2>Profiles</h2>
      <button className="close-profile" onClick={close} aria-label="Close">
        <i className="fa-solid fa-circle-xmark" aria-hidden="true" />
      </button>
    </div>
    {store.users.map(u => <button className="line" key={u.id} onClick={() => select({ ...store, active: u.id })}>
      {u.username}{u.id === store.active && <Icon name="check"/>}</button>)}
    <form className="stack" onSubmit={e => { e.preventDefault(); create() }}>
      <label>New profile<input value={name} onChange={e => setName(e.target.value)} maxLength={32} placeholder="Your name"/></label>
      {duplicate && <small>This name is already in use.</small>}
      <button className="primary" disabled={!name.trim() || duplicate}>Create profile</button>
    </form>
  </dialog>
}
