import type { Entry } from '../types/learning'

export const modes = {
  flashcards: 'Flashcards',
  quiz: 'Quiz',
  speaking: 'Listening & Speaking Exercise',
  typing: 'Typing',
}

// Preserve the target script while accepting equivalent Unicode forms.
export function matchesTyping(card: Entry, text: string) {
  return text.trim().normalize('NFKC') === card.japanese.trim().normalize('NFKC')
}

// Ignore speech punctuation and convert katakana transcripts to hiragana.
function spokenForm(text: string) {
  return text.normalize('NFKC').replace(/[\s\p{P}]/gu, '')
    .replace(/[ァ-ヶ]/g, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60))
}

// Compare the full transcript with the spelling or intended reading.
export function matchesSpeech(card: Entry, transcript: string) {
  const heard = spokenForm(transcript)
  return !!heard && (heard === spokenForm(card.japanese) || heard === spokenForm(card.reading))
}
