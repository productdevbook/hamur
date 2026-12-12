/** Shiki, loaded on first use, with a dark and a light theme at once (switched by CSS). */
import type { HighlighterCore } from 'shiki/core'

const THEME = 'vitesse-black'
const LIGHT = 'github-light-high-contrast'
const LANGS = ['tsx', 'vue', 'svelte', 'typescript', 'css', 'html'] as const
let highlighter: Promise<HighlighterCore> | undefined

export const shikiThemes = () => [
  import('shiki/themes/vitesse-black.mjs'),
  import('shiki/themes/github-light-high-contrast.mjs'),
]
export const shikiLangs = () => [
  import('shiki/langs/tsx.mjs'),
  import('shiki/langs/vue.mjs'),
  import('shiki/langs/svelte.mjs'),
  import('shiki/langs/typescript.mjs'),
  import('shiki/langs/css.mjs'),
  import('shiki/langs/html.mjs'),
]

const load = () =>
  (highlighter ??= Promise.all([
    import('shiki/core'),
    import('shiki/engine/oniguruma'),
  ]).then(([{ createHighlighterCore }, { createOnigurumaEngine }]) =>
    createHighlighterCore({
      themes: shikiThemes(),
      langs: shikiLangs(),
      engine: createOnigurumaEngine(import('shiki/wasm')),
    }),
  ))

export function themedHtml(
  highlighter: HighlighterCore,
  code: string,
  lang: string,
  lines: Set<number> = new Set(),
) {
  return highlighter.codeToHtml(code, {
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

/**
 * Both themes at once, as CSS variables (`--shiki-dark`, `--shiki-light`), for a page that switches
 * between them. `lines` are zero-based lines to mark.
 */
export async function highlightThemed(code: string, lang: string, lines: Set<number> = new Set()) {
  return themedHtml(await load(), code, lang, lines)
}
