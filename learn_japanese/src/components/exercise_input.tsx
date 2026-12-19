import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Recognizer, SpeechWindow } from '../types/speech'

interface InputProps {
  submit: (text: string) => void
  answer: string
}

// Let Japanese input methods finish composing characters before submitting.
export function TypingInput({ submit, answer }: InputProps) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.focus() }, [])

  return <div className="stack typing">
    <label>Type the text above using a Japanese keyboard
      <input ref={input} lang="ja" autoComplete="off" spellCheck={false} value={text}
        readOnly={!!answer} onChange={event => setText(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
          if (!answer && text.trim()) submit(text)
        }}/>
    </label>
    {!answer && <button className="primary" disabled={!text.trim()} onClick={() => submit(text)}>Check answer</button>}
  </div>
}

const failures: Record<string, string> = {
  'not-allowed': 'Allow microphone access in your browser and try again.',
  'service-not-allowed': 'Speech recognition is blocked by this browser.',
  'audio-capture': 'Check that your microphone is connected and available.',
  'no-speech': 'No speech detected. Try speaking closer to the microphone.',
  'language-not-supported': 'Japanese speech recognition is unavailable on this device.',
  network: 'Speech recognition could not connect. Check your connection and try again.',
}

// Play the intended reading and accept one final Japanese transcript per card.
export function SpeakingInput({ reading, submit, answer }: InputProps & { reading: string }) {
  const browser = window as SpeechWindow
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
  const canPlay = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance
  const active = useRef<Recognizer | null>(null)
  const playback = useRef<SpeechSynthesisUtterance | null>(null)
  const [playing, setPlaying] = useState(false)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const latestSubmit = useRef(submit)
  useLayoutEffect(() => { latestSubmit.current = submit }, [submit])

  // Discard late events before cancelling audio or recognition.
  function cancel() {
    const mic = active.current
    active.current = null
    mic?.abort()
    if (playback.current) {
      playback.current = null
      window.speechSynthesis.cancel()
    }
  }

  useLayoutEffect(() => {
    // Release the microphone whenever the learner leaves the exercise or tab.
    function hide() {
      if (document.hidden) {
        cancel()
        setPlaying(false)
        setListening(false)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      cancel()
    }
  }, [])

  // Speak the kana reading so ambiguous kanji use the deck pronunciation.
  function play() {
    if (!canPlay || active.current) return
    if (playing) {
      cancel()
      setPlaying(false)
      return
    }
    const synth = window.speechSynthesis
    const utterance = new SpeechSynthesisUtterance(reading)
    utterance.lang = 'ja-JP'
    utterance.rate = 0.85
    const voice = synth.getVoices().find(item => /^ja([-_]|$)/i.test(item.lang))
    if (voice) utterance.voice = voice
    playback.current = utterance
    setError('')
    setPlaying(true)

    // Ignore events from a cancelled utterance.
    function finish(failed: boolean) {
      if (playback.current !== utterance) return
      playback.current = null
      setPlaying(false)
      if (failed) setError('Playback failed. Check that your device has a Japanese voice.')
    }

    utterance.onend = () => finish(false)
    utterance.onerror = () => finish(true)
    try {
      synth.speak(utterance)
    } catch {
      finish(true)
    }
  }

  // Request microphone access only when the learner presses Speak.
  function speak() {
    if (active.current) {
      cancel()
      setListening(false)
      return
    }
    if (!Recognition || playing || answer) return
    setError('')
    try {
      const mic = new Recognition()
      active.current = mic
      mic.lang = 'ja-JP'
      mic.continuous = false
      mic.interimResults = false

      // End the attempt once, without scoring errors or silence.
      function finish(message: string) {
        if (active.current !== mic) return
        active.current = null
        setListening(false)
        setError(message)
      }

      mic.onresult = event => {
        if (active.current !== mic) return
        const result = event.results[event.resultIndex]
        if (!result?.isFinal) return
        const text = result[0]?.transcript.trim()
        if (!text || !/[\p{L}\p{N}]/u.test(text)) return
        finish('')
        mic.abort()
        latestSubmit.current(text)
      }
      mic.onerror = event => finish(failures[event.error] ?? 'Speech recognition failed. Please try again.')
      mic.onend = () => finish('No speech recognized. Please try again.')
      mic.start()
      setListening(true)
    } catch {
      active.current = null
      setListening(false)
      setError('Could not start speech recognition. Check browser permissions.')
    }
  }

  return <div className="stack">
    <div className="grid">
      <button className="secondary" disabled={listening || !canPlay} onClick={play}>
        {playing ? 'Stop playback' : 'Listen'}</button>
      <button className="primary" disabled={playing || !!answer || !Recognition} onClick={speak}>
        {listening ? 'Cancel microphone' : 'Speak'}</button>
    </div>
    {!canPlay && <small>Speech playback is unavailable in this browser.</small>}
    {!Recognition ? <small role="alert">This browser does not support speech recognition. You can listen or try another browser to earn points.</small>
      : <small role="status">{listening ? 'Listening… Say the Japanese text once.' : answer
        ? <>Heard <strong lang="ja">{answer}</strong></>
        : 'Speak once to submit. Your browser may send audio to its speech service. The app does not save recordings.'}</small>}
    {error && <small role="alert">{error}</small>}
  </div>
}
