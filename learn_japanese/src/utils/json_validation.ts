// Require a JSON object and optionally check its complete list of fields.
export function checkObject(value: unknown, path: string, fields?: readonly string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw Error(path + ' must be an object.')
  }
  if (!fields) return
  for (const field of fields) {
    if (!Object.hasOwn(value, field)) throw Error(path + ' is missing ' + field + '.')
  }
  for (const key of Object.keys(value)) {
    if (!fields.includes(key)) throw Error(path + ' has an unexpected field: ' + key + '.')
  }
}

// Reject blank strings and avoid converting other JSON types into text.
export function checkText(value: unknown, path: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) throw Error(path + ' must be a nonempty string.')
}

// Show validation failures without exposing raw JSON or browser parser messages.
export function importError(error: unknown) {
  if (error instanceof SyntaxError) return 'Invalid JSON syntax. Check the file and try again.'
  return error instanceof Error ? error.message : 'Unable to read the selected file.'
}
