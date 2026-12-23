import { createContext, useContext, useEffect, useState } from 'react'
import { codeKey } from '../lib/code-key'

/**
 * The highlighted HTML of a docs page's code, by `codeKey`: made on the server, so the page needs
 * no highlighter. A `Code` outside it highlights in the browser.
 */
export const Highlighted = createContext<Record<string, string> | null>(null)

/** Shiki's HTML for the code, both themes; the plain code until it is ready. */
export function Code({ code, lang, id }: { code: string; lang: string; id?: string }) {
  const sent = useContext(Highlighted)
  const [html, setHtml] = useState('')
  useEffect(() => {
    if (sent) return
    let live = true
    setHtml('')
    void import('../lib/highlight')
      .then(({ highlightThemed }) => highlightThemed(code, lang))
      .then((out) => live && setHtml(out))
    return () => {
      live = false
    }
  }, [code, lang, sent])
  const shown = sent ? (sent[codeKey(code, lang)] ?? '') : html
  return shown ? (
    <div id={id} className="u-code" data-lang={lang} dangerouslySetInnerHTML={{ __html: shown }} />
  ) : (
    <div id={id} className="u-code" data-lang={lang}>
      <pre className="shiki" tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  )
}
