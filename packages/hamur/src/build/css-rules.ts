import { COMMENT, STYLES, TOKEN } from "./css-imports.ts"
import { applyEdits, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

const MEDIA_QUERY = /^@(?:media|import|custom-media)\b/i
const LENGTH = String.raw`([\w.+-]+(?:\((?:[^()]|\([^()]*\))*\))?)`
const BELOW_OR_ABOVE = new RegExp(String.raw`\b((?:device-)?(?:width|height)\s*)([<>])(?!=)\s*${LENGTH}(?=\s*\))`, "gi")
const VALUE_FIRST = new RegExp(String.raw`(\(\s*)${LENGTH}\s*([<>])(?!=)(?=\s*(?:device-)?(?:width|height)\b)`, "gi")

const offset = (length: string, sign: "+" | "-") => `calc(${/^[+-]?0+$/.test(length) ? "0px" : length} ${sign} .02px)`

function offsetRanges(query: string): string {
  return query
    .replace(
      BELOW_OR_ABOVE,
      (_, name: string, op: string, length: string) => `${name}${op}= ${offset(length, op === "<" ? "-" : "+")}`,
    )
    .replace(
      VALUE_FIRST,
      (_, open: string, length: string, op: string) => `${open}${offset(length, op === ">" ? "-" : "+")} ${op}=`,
    )
}

/**
 * Moves a strict media range off its bound and writes it inclusive, `undefined` when `css` has none: Chrome gives a `max-width`
 * 1/64 px of slack, so `width < X` has to end more than that below X.
 */
export function strictRanges(css: string): string | undefined {
  const edits: Edit[] = []
  let start = 0
  let parens = 0
  for (const { 0: token, index: at } of css.matchAll(TOKEN)) {
    if (token === "(") parens++
    else if (token === ")") parens = Math.max(0, parens - 1)
    else if (parens > 0 || !/^[{};]$/.test(token)) continue
    else {
      const raw = css.slice(start, at)
      if (/[<>]/.test(raw) && MEDIA_QUERY.test(raw.replace(COMMENT, "").trim())) {
        const ranged = offsetRanges(raw)
        if (ranged !== raw) edits.push({ start, end: at, text: ranged })
      }
      start = at + 1
    }
  }
  return edits.length ? applyEdits(css, edits) : undefined
}

/** The last transform of every stylesheet, whatever wrote it: the next reader is Bun's CSS parser. */
export const cssRulesStep: ChainStep = {
  name: "hamur:css-rules",
  files: /\.css$/,
  sees: (path) => STYLES.test(path),
  code: /[<>]/,
  transform: (code, { loader }) => (loader === "css" ? strictRanges(code) : undefined),
}
