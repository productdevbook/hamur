/** Shiki, loaded on first use, with a dark and a light theme at once (switched by CSS). */
import type { HighlighterGeneric } from 'shiki'

const THEME = 'vitesse-black'
const LANGS = ['tsx', 'vue', 'svelte', 'typescript', 'css', 'html'] as const
let highlighter: Promise<HighlighterGeneric<any, any>> | undefined

const LIGHT = 'github-light-high-contrast'
const load = () =>
  (highlighter ??= import('shiki').then(({ createHighlighter }) =>
    createHighlighter({ themes: [THEME, LIGHT], langs: [...LANGS] }),
  ))

/**
 * Both themes at once, as CSS variables (`--shiki-dark`, `--shiki-light`), for a page that switches
 * between them. `lines` are zero-based lines to mark.
 */
export async function highlightThemed(code: string, lang: string, lines: Set<number> = new Set()) {
  return (await load()).codeToHtml(code, {
    lang: LANGS.includes(lang as (typeof LANGS)[number]) ? lang : 'text',
    themes: { dark: THEME, light: LIGHT },
    defaultColor: false,
    transformers: [
      {
        line(node, line) {
          if (lines.has(line - 1)) this.addClassToHast(node, 'hl')
        },
      },
    ],
  })
}
