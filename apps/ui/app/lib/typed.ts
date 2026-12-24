/** What the reader typed in the search before its sheet was there. */
let typed = ''

export const keepTyped = (text: string) => {
  typed = text
}

export const typedText = () => typed
