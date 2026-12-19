import { useState } from 'react'
import type { Category, Session } from './types/learning'
import { record, themes, useProgress } from './utils/progress'
import { Home, Navbar, ProfilePicker, type Page } from './components/home'
import { ModeSelection } from './components/mode_selection'
import { Flashcards, ScoredSession } from './components/session'
import { Scoreboard, Settings } from './components/dashboard'
import { categories } from './utils/decks'
import { useDecks } from './utils/deck_files'

const themeIcons = { day: 'fa-sun', dusk: 'fa-mountain-sun', night: 'fa-moon' }

// Coordinate navigation and pass the active learner to each screen.
export default function App() {
  const { store, user, warning, save, update } = useProgress()
  const { decks, replaceDeck } = useDecks()
  const [page, setPage] = useState<Page>('Home')
  const [category, setCategory] = useState<Category>('hiragana')
  const [session, setSession] = useState<Session>()
  const [profiles, setProfiles] = useState(false)

  // Leave the current activity without losing submitted answers.
  function navigate(next: Page) {
    setSession(undefined)
    setPage(next)
    window.scrollTo(0, 0)
  }

  const theme = user.settings.theme
  const nextTheme = themes[(themes.indexOf(theme) + 1) % themes.length]
  const themeLabel = 'Current theme: ' + theme + '. Switch to ' + nextTheme

  // Cycle through the three times of day.
  function toggleTheme() {
    update({ ...user, settings: { ...user.settings, theme: nextTheme } })
  }

  const props = { user, session: session!, exit: () => navigate('Practice'),
    review: (event: Parameters<typeof record>[2]) => update(record(user, category, event)) }

  return <div className="app" data-theme={user.settings.theme}>
    <header><div className="container toolbar">
      <button className="brand" onClick={() => navigate('Home')}><img src="/japanese-gate.png" alt="" />Kotoba</button>
      <Navbar page={page} navigate={navigate} />
      <button className="circle theme-button" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
        <span key={theme} aria-hidden="true"><i className={'fa-solid ' + themeIcons[theme]} /></span>
      </button>
    </div></header>
    <main className="container">
      {warning && <p role="alert">{warning}</p>}
      {page === 'Home' && <Home user={user} decks={decks} profiles={() => setProfiles(true)}
        choose={key => { setCategory(key); navigate('Practice') }} />}
      {page === 'Practice' && (session
        ? session.mode === 'flashcards' ? <Flashcards {...props}/> : <ScoredSession {...props}/>
        : <ModeSelection key={category} category={category} categories={categories} user={user} decks={decks}
          choose={setCategory} start={next => { setSession(next); window.scrollTo(0,0) }} />)}
      {page === 'Scoreboard' && <Scoreboard user={user} decks={decks}/>}
      {page === 'Settings' && <Settings {...{ store, user, update, save, decks, replaceDeck }} profiles={() => setProfiles(true)}/>}
    </main>
    {profiles && <ProfilePicker store={store} close={() => setProfiles(false)}
      select={next => { save(next); setProfiles(false) }} />}
  </div>
}
