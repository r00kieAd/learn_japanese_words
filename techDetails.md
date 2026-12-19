# Kotoba technical reference

Kotoba runs in the browser. It reads Japanese learning material from JSON files and saves each learner's progress locally. The paths below start in `learn_japanese/` unless stated otherwise.

## Tools and languages

- React builds the interface from components. A component is a function that returns what you see on screen.
- TypeScript checks the types of values passed between functions. Files ending in `.tsx` can also contain JSX, the HTML-like syntax React uses to describe the interface.
- Sass compiles the project's `.scss` files into CSS. SCSS lets related styles sit together using nested selectors.
- Vite runs the development server, refreshes the page as files change and builds the production files in `dist/`.
- Babel runs the React Compiler, which can reuse earlier calculations and reduce unnecessary rendering.
- Node.js runs the development tools and tests. npm installs packages and runs the scripts in `package.json`.
- ESLint checks for common coding mistakes, including incorrect use of React hooks.

## Follow one quiz answer

1. `ModeSelection` filters the deck. Its `begin()` function calls `makeQuiz()` to prepare questions.
2. `ScoredSession` displays a question. Selecting an answer calls `submit()`, which checks the answer and prevents a second submission.
3. The `review` callback in `App` passes the answer to `record()`. A correct answer adds 10 points and marks the card learned. A wrong answer adds no points and marks it for revision.
4. `record()` returns an updated profile. `update()` replaces that profile in the list, and `save()` writes the list and active profile ID to browser storage.
5. React displays the updated state. `Scoreboard` uses the saved totals to calculate accuracy and show progress.

For example, three correct answers and one wrong answer earn 30 points with 75% accuracy. Leaving early keeps those answers. The quiz enters the completed history only after the final answer.

## React basics used here

- Props are values or functions a parent passes to a component. For example, `App` gives `ScoredSession` the current session and a function for reporting answers.
- `useState()` remembers values between renders, such as the current card number. Its setter asks React to render with the new value.
- `useEffect()` runs code after rendering. The app uses it to open a dialog, listen for key presses and check for a new day. Cleanup functions remove listeners and stop timers.
- `useRef()` keeps a reference to a page element so a component can open the profile dialog or file picker.

## Startup and navigation

`index.html` provides the root element and loads Font Awesome and Google Fonts. In `src/main.tsx`, `createRoot()` connects React to that element and `render()` displays `App`. `StrictMode` enables extra checks during development.

`vite.config.ts` uses `defineConfig()` to configure Vite. It allows the development server to read the sibling `data/` folder. `tsconfig.app.json` lets TypeScript resolve the JSON imports.

### src/app.tsx

- `App()` holds the current page, deck, session and profile dialog state. It chooses which screen to display.
- `navigate(next)` ends the current practice view, changes the page and scrolls to the top.
- `toggleTheme()` cycles through Day, Dusk and Night and saves the choice for the active learner.

### src/components/home.tsx

- `Icon()` displays a named SVG symbol from `public/icons.svg`. The theme button uses Font Awesome separately.
- `Navbar()` builds the navigation buttons and identifies the current page.
- `Progress()` shows a progress bar and a rounded percentage. An empty deck displays 0%.
- `Week()` looks up activity from Monday through Sunday and counts active days.
- `Home()` displays the learner, streak, points, deck sizes and progress. Selecting a deck opens Practice.
- `ProfilePicker()` displays existing learners and a form for creating a profile.
- `create()` rejects blank or duplicate names, adds a new profile and makes it active.

## Learning data and quiz generation

### src/types/learning.ts

This file describes the data shared by the components and utilities. TypeScript checks these definitions during development. The app also checks imported data at runtime because a JSON file can contain unexpected values.

- `Kana`, `Kanji` and `Vocabulary` describe the card formats. `Entry` accepts any of the three.
- `Choice` and `Question` describe the answer options, optional hints, prompt and correct answer.
- `Session` holds the selected cards and optional quiz questions. `Review` reports one learning action. `Result` summarizes a completed scored session.
- `Preferences` holds settings. `Profile` holds one learner's settings and progress. `Store` holds all profiles and the active profile ID.

### src/utils/decks.ts

This file imports `hiragana.json`, `katakana.json`, `kanji.json` and `japanese_vocabulary.json` from the repository's `data/` folder. Flashcards and quizzes share these entries.

- `readDeck(data, kana)` checks required fields, skips incomplete entries and keeps the first valid card for each Japanese spelling in a deck.
- `directions(category)` returns the supported prompt and answer fields, such as Japanese to English or romaji to kana.
- `cardKey(category, card)` combines the deck and Japanese spelling, such as `hiragana:あ`. This keeps marks separate across decks.
- `learned(user, category)` counts cards in the current deck that the learner has marked or answered as learned.
- `shuffle(items)` randomly swaps elements in a copy of the list so the original order remains available.
- `value(card, field)` reads a requested field and handles cards without an English meaning.
- `makeQuiz(cards, [from, to], length)` groups cards by prompt, chooses one valid answer and adds three distinct wrong answers. It shuffles the options and skips prompts without enough choices.

For example, both じ and ぢ can be written as `ji`. When the prompt is `ji`, the quiz excludes the other valid spelling from the wrong answers. A `Map` groups answers by prompt, and a `Set` keeps the answers unique.

### src/components/mode_selection.tsx

- `ModeSelection()` collects the deck, character filter, revision preference, practice mode, question type and session length.
- `begin()` starts flashcards with the filtered cards or builds a quiz. For speaking and typing it shuffles the cards and takes up to the selected session length. It shows a message if the selection cannot produce a valid question.

### src/components/session.tsx

- `Flashcards()` tracks the current card, card order and visible side. Shuffle randomizes the order. Restart restores the original order.
- `move(next)` checks that the position exists and shows the front of the selected card.
- `flip()` switches sides. Revealing the back records activity without awarding points.
- `mark(value)` saves Learned or Needs revision and advances when another card is available.
- `keyboard(event)` handles the arrow keys for movement and F for flipping. Space also flips the card when the page body has focus.
- `language(text)` detects Japanese characters and sets the language used for quiz typography.
- `ScoredSession()` displays quiz, speaking or typing prompts, tracks progress and shows the result.
- `submit(text)` checks one answer, updates the session score and sends the review to `App`. The last answer also sends a completed session result.

### src/components/exercise_input.tsx

- `TypingInput()` accepts Japanese keyboard input. It waits for character conversion to finish before treating Enter as a submission.
- `SpeakingInput()` coordinates playback and microphone use. Only one can run at a time.
- `play()` reads the kana pronunciation aloud using a Japanese speech synthesis voice.
- `speak()` starts one Japanese recognition attempt. The final transcript goes to `submit()`. Each audio operation has a local `finish()` handler to clear its status and report errors.
- `cancel()` stops active audio and ignores late recognition results. The `hide()` handler cancels when the tab becomes hidden.

### src/utils/exercises.ts

- `matchesTyping()` normalizes Unicode width and composition, then compares the spelling in the displayed script.
- `spokenForm()` removes spaces and punctuation and converts katakana to hiragana.
- `matchesSpeech()` checks the normalized transcript against the card's Japanese spelling and reading.

## Profiles, scores and storage

### src/utils/progress.ts

The browser stores progress under `kotoba.progress.v1` in `localStorage`. The app reads `data/score.json` when no saved data exists. It never writes to that file. Profiles stay in the same browser and site address unless the learner transfers a backup.

- `preferredTheme()` chooses Day or Night from the device's appearance preference.
- `day(offset, now)` returns a local date in `YYYY-MM-DD` format. An offset of -1 gives yesterday.
- `streak(user, now)` returns the current streak if the learner practiced today or yesterday. A full missed day resets the displayed count to zero.
- `newUser(username, id)` creates a profile with default settings and empty progress. It generates an ID if none is supplied.
- `record(user, category, review, now)` updates daily activity, streaks, card marks, answer counts, points and quiz history. Multiple actions on one day increase activity but extend the streak only once.
- `object(value)` checks that a value is an object and excludes arrays and null.
- `count(value)` checks that a counter is a nonnegative safe integer.
- `dateKey(value)` checks that a date has the expected format and represents a real calendar day.
- `validProfile(user)` checks a learner's identity, counters, settings, marks, activity and quiz results.
- `parseStore(raw)` reads JSON, converts older theme names and validates profiles. It rejects duplicate IDs and an active ID that matches no profile.
- `load()` reads saved progress or the initial score file. If loading fails, it opens a temporary Learner profile and shows a warning.
- `useProgress()` is a custom React hook that provides the active learner, stored profiles, warnings and save functions. It checks the date every 30 seconds so the display can update after midnight.
- `save(next)` saves the full store as JSON and updates React state. If storage fails, the changes remain in memory and the app warns the learner to export a backup.
- `update(profile)` replaces one profile by ID and calls `save()`. For supported browsers, it also coordinates the theme transition with React's screen update.
- `exportStore(store)` turns all profiles into a dated JSON download and releases the temporary download link afterward.
- `playTone(positive)` uses the browser's Web Audio API to generate a short high or low tone.

### src/components/dashboard.tsx

- `Scoreboard()` calculates accuracy from correct and incorrect answers. It shows points, deck progress, streaks, activity and the six most recent completed sessions.
- `Settings()` displays profile controls, theme, romaji, reading hints, sound, session length and backup options.
- `change(next)` merges changed preferences with the learner's other settings and saves them.
- `restore(file)` reads and validates a backup, then asks before replacing all local profiles. An invalid file leaves existing profiles unchanged.
- `reset()` asks for confirmation and clears the active learner's progress while preserving their ID, name and settings.

## Styles and tests

- `src/stylesheet/main.scss` defines the mobile layout, wider-screen rules and component styles. Japanese text uses Noto Sans JP.
- `src/stylesheet/theme.scss` defines the Day, Dusk and Night colors. Components reuse CSS variables such as `--bg` and `--ink`. Changing `data-theme` on the app switches the active values.
- `tests/learning.test.mjs` uses Node's test runner to check quiz choices, session limits, streaks, scores, backups and theme migration. Run `node --test tests/learning.test.mjs` from `learn_japanese/`.
