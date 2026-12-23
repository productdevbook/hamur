/** What the site says while something is on its way, in the page's language: the server wrote it on the sign. */
export interface WaitWords {
  /** After `SLOW`. */
  slow: string
  /** A part of the page did not come. */
  gone: string
  offline: string
  again: string
}

export const ENGLISH: WaitWords = {
  slow: 'Still loading',
  gone: 'This part did not load.',
  offline: 'You are offline.',
  again: 'Try again',
}

/** How long a wait is before it is said in words, in milliseconds. */
export const SLOW = 3000

export const wordOf = (name: keyof WaitWords) =>
  document.querySelector<HTMLElement>('.wait > span')?.dataset[name] ?? ''

/** Says it to a screen reader, in the page's one status for this. */
export function say(name?: keyof WaitWords) {
  const status = document.querySelector('.wait [role="status"]')
  const text = name ? wordOf(name) : ''
  if (status && status.textContent !== text) status.textContent = text
}
