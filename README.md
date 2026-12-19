# Kotoba

Kotoba is a Japanese learning app for desktop and mobile. Practice Hiragana, Katakana, Kanji and vocabulary with flashcards, multiple-choice quizzes, listening and speaking, or typing.

The app uses React, TypeScript, SCSS and Vite. It runs in the browser without a backend, database or sign-in. Each learner has a local profile.

## Run the app

Use Node.js 22.12 or newer with npm. From the repository root, run these commands in PowerShell.

```powershell
Set-Location learn_japanese
npm.cmd ci
npm.cmd run dev
```

Open the local address printed by Vite. Run the following commands from the same folder when needed.

- `npm.cmd run lint` checks the code.
- `node --test tests/learning.test.mjs` runs the learning and progress tests.
- `npm.cmd run build` checks TypeScript and builds the app in `dist/`.
- `npm.cmd run preview` serves the production build locally.

## Add or switch users

1. Select the learner's name on Home or open Settings and select Switch profile.
2. Enter a unique name of up to 32 characters under New profile.
3. Select Create profile. The app switches to the new learner with zero points.

To switch back, open the same menu and select an existing name. Each profile has its own scores, card progress, streaks, quiz history and settings. Anyone using the same browser can switch profiles.

## Practice

Choose a deck on Home or open Practice. For Hiragana and Katakana, choose All, Basic characters, Dakuten, Handakuten or Yōon. Turn on Revision only to practice cards marked Needs revision.

Flashcards show the Japanese text first. Tap a card or press F to reveal its reading, romaji and English meaning where available. Use Previous and Next or the arrow keys to move between cards. Shuffle changes the order. Restart returns to the first card in the original order. Mark each card Learned or Needs revision to update its status.

Quizzes offer four answers per question. Choose a question type and a session length. The app randomizes questions and answer positions, locks each answer after selection and shows the correct answer. A quiz needs four distinct answer choices and may be shorter than requested if the selection has too few unique questions.

- Hiragana and Katakana support kana to romaji and romaji to kana.
- Kanji and Vocabulary support Japanese to English and English to Japanese.
- Kanji also supports Japanese to hiragana reading.

Listening & Speaking Exercise plays the card's Japanese reading when you select Listen. Select Speak, allow microphone access and repeat the word once. The first recognized phrase is submitted automatically. The app accepts the written word or its reading and ignores punctuation. Recognition can mishear short sounds. A speech error or cancelled attempt earns no score and lets you retry.

Speech uses browser features with no extra npm packages. Japanese playback needs a Japanese voice. Speech recognition depends on browser support and may send audio to a browser service. The app does not store recordings or transcripts.

Typing shows the Japanese text to copy. Use a Japanese keyboard, finish any character conversion, then press Enter or select Check answer. Match the displayed spelling and script. For example, type ア for ア, even though あ has the same pronunciation.

## Scores, progress and streaks

- A correct quiz, speaking or typing answer adds 10 points to both the total and the deck score. It marks the card Learned.
- An incorrect answer adds no points and marks the card Needs revision. Flashcards never change the score.
- Each answer is saved immediately, even if you leave early. The final answer records the session as completed.
- Accuracy is the percentage of submitted answers that were correct. Deck progress is the percentage of cards currently marked Learned.
- Revealing a flashcard, marking a card or submitting a scored answer counts as activity. The streak increases once per local calendar day. Missing a full day resets the current streak and preserves the longest streak.

Open Scoreboard to see total and deck scores, correct and incorrect answers, accuracy, deck progress, streaks, daily activity, the completed session count and the six most recent results.

## Settings

- Switch profile opens the list of learners and the new profile form.
- Theme selects Day for a light background, Dusk for warm sunset colors or Night for a dark background. The header button cycles through all three.
- Show romaji on flashcards and speaking exercises displays the pronunciation in Latin letters.
- Show reading hints in quizzes displays hiragana below answers containing kanji or katakana.
- Sound effects plays a short tone when you flip a card or answer a question.
- Default session length sets the starting choice to 10, 20 or 30 questions. You can change it for an individual scored session.
- Export JSON downloads a backup of all profiles, progress and settings.
- Import JSON checks a backup and asks for confirmation before replacing all local profiles. It does not merge profiles. Export your current progress first.
- Reset my progress clears the active learner's scores, card marks, streaks and history after confirmation. It keeps the profile, settings and other learners.

## How progress is stored

When there is no saved progress, the app reads `data/score.json` to create the initial Learner profile. It saves the active profile ID and all profiles in the browser's `localStorage` under `kotoba.progress.v1`. The app never writes back to `score.json`. Editing that file does not update existing browser profiles.

Progress is local to the browser and site address, including the port. Clearing site data can erase it. To move progress to another browser or device, export a backup on the original device and import it on the new one.

## Update the learning data

The `data/` folder sits beside `learn_japanese/`. Each deck file contains a JSON array. The app uses the same entries for flashcards, quiz questions and answer choices.

- `hiragana.json` and `katakana.json` use `japanese`, `reading`, `romaji` and `type`. Use `basic`, `dakuten`, `handakuten` or `yoon` for the filter.
- `japanese_vocabulary.json` uses `japanese`, `reading`, `romaji` and `english`.
- `kanji.json` uses the vocabulary fields plus `source` to identify where the entry came from.

To add a word, insert an object like this inside the array in `data/japanese_vocabulary.json`. Separate entries with commas and save the file as UTF-8.

```json
{
  "japanese": "青空",
  "reading": "あおぞら",
  "romaji": "aozora",
  "english": "blue sky"
}
```

Keep required fields filled in and use hiragana for the reading. The app skips incomplete cards and keeps the first valid entry for each Japanese spelling in a deck. It identifies saved card marks by deck and Japanese spelling, so changing the spelling creates a new card for progress tracking.

Save the file and refresh the development page to check the deck. For a deployed site, rebuild and publish the updated `dist/` folder. Adding cards requires no component changes.

## Project files

Inside `learn_japanese/src/`, `main.tsx` starts React and `app.tsx` manages navigation. Screens and controls live in `components/`, shared types in `types/` and illustrations in `assets/`. The `public/` folder holds the logo, favicon and icons.

- `utils/decks.ts` reads and filters entries and generates quizzes.
- `utils/progress.ts` manages profiles, scoring, streaks, storage and backups.
- `stylesheet/theme.scss` defines the theme colors and transitions.
- `stylesheet/main.scss` controls layout, typography and responsive styles.
