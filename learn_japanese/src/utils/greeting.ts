// Select the greeting for a local hour on the 24-hour clock.
export function greeting(hour: number) {
  if (hour >= 5 && hour < 12) return { japanese: 'おはよう', romaji: 'Ohayou' }
  if (hour >= 12 && hour < 17) return { japanese: 'こんにちは', romaji: 'Konnichiwa' }
  return { japanese: 'こんばんは', romaji: 'Konbanwa' }
}
