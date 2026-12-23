/**
 * Shiki on the server of the deployed site: the JavaScript regex engine, since a Worker cannot
 * compile Oniguruma's WebAssembly from bytes. The docs pages' code is highlighted here and sent as
 * HTML.
 */
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { codeKey } from './code-key'
import { shikiLangs, shikiThemes, themedHtml } from './highlight'

let highlighter: Promise<HighlighterCore> | undefined
const done = new Map<string, string>()

export async function highlightOnServer(code: string, lang: string) {
  const key = `${lang}\0${code}`
  const known = done.get(key)
  if (known !== undefined) return known
  highlighter ??= createHighlighterCore({
    themes: shikiThemes(),
    langs: shikiLangs(),
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  })
  const html = themedHtml(await highlighter, code, lang)
  done.set(key, html)
  return html
}

/** The blocks' HTML by `codeKey`, as `Highlighted` (components/Code.tsx) takes it. */
export async function highlightBlocks(blocks: { code: string; lang: string }[]) {
  const html = await Promise.all(blocks.map((b) => highlightOnServer(b.code, b.lang)))
  return Object.fromEntries(blocks.map((b, i) => [codeKey(b.code, b.lang), html[i]]))
}
