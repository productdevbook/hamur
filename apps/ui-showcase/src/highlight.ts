/** Shiki, loaded on first use, with one dark theme that sits on the site's black ground. */
import type { HighlighterGeneric } from 'shiki'

const THEME = 'vitesse-black'
const LANGS = ['tsx', 'vue', 'svelte', 'typescript', 'css'] as const
let highlighter: Promise<HighlighterGeneric<any, any>> | undefined

export async function highlight(code: string, lang: (typeof LANGS)[number] | string) {
  highlighter ??= import('shiki').then(({ createHighlighter }) =>
    createHighlighter({ themes: [THEME], langs: [...LANGS] }),
  )
  return (await highlighter).codeToHtml(code, { lang, theme: THEME })
}

/** Copies text, or selects `fallback` so the reader can press the shortcut. */
export async function copyText(text: string, fallback?: Element) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    if (fallback) {
      const range = document.createRange()
      range.selectNodeContents(fallback)
      getSelection()?.removeAllRanges()
      getSelection()?.addRange(range)
    }
    return false
  }
}

/** Shows `text` on a button for a moment, then puts its label back. */
export function flash(button: HTMLElement, text: string) {
  const label = button.dataset.label ?? button.textContent ?? ''
  button.dataset.label = label
  button.textContent = text
  setTimeout(() => (button.textContent = label), 1500)
}
