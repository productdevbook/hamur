/** What the reader typed in the search before its sheet was there. */
let typed = ''

export const keepTyped = (text: string) => {
  typed = text
}

/** The text, once: the next sheet starts empty. */
export function takeTyped() {
  const text = typed
  typed = ''
  return text
}
