import { applyEdits, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

const TOKEN =
  /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?|\burl\((?!\s*["'])(?:\\[\s\S]|[^)\\])*\)|\\[\s\S]|[{}();]/gi
const COMMENT = /\/\*[\s\S]*?\*\//g
const STYLES = /\.(?:css|s[ac]ss|less|styl)$/
const RULE_LIST = /^@(?:media|supports|layer|container|scope|starting-style|-moz-document)\b/i
const MEDIA_QUERY = /^@(?:media|import|custom-media)\b/i
/** A selector every browser Bun builds for reads, so two such rules in a row merge instead of one replacing the other. */
const PLAIN = /^(?:[\w.#>+~*,-]|\\.|:root)+$/
const LENGTH = String.raw`([\w.+-]+(?:\((?:[^()]|\([^()]*\))*\))?)`
const BELOW_OR_ABOVE = new RegExp(String.raw`\b((?:device-)?(?:width|height)\s*)([<>])(?!=)\s*${LENGTH}(?=\s*\))`, "gi")
const VALUE_FIRST = new RegExp(String.raw`(\(\s*)${LENGTH}\s*([<>])(?!=)(?=\s*(?:device-)?(?:width|height)\b)`, "gi")

/** The rules Bun compares with each other: one block's, or those of every `@media` block with one query, which Bun joins. */
interface RuleList {
  selectors: Set<string>
  /** The selector of the rule just before, when a rule with the same one merges into it. */
  mergeable?: string
  supports?: string
  media: Map<string, RuleList>
  nested: boolean
}

interface Block {
  start: number
  prelude: string
  /** `undefined` in a block that holds no rules, such as `@keyframes`. */
  list?: RuleList
  rules?: RuleList
  /** Bun drops an empty block, so it separates nothing. */
  filled: boolean
  hasBlocks: boolean
}

const ruleList = (nested: boolean): RuleList => ({ selectors: new Set(), media: new Map(), nested })

const offset = (length: string, sign: "+" | "-") => `calc(${/^[+-]?0+$/.test(length) ? "0px" : length} ${sign} .02px)`

function strictRanges(query: string): string {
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
 * Rewrites what Bun's CSS bundler gets wrong up to 1.4.5 (https://github.com/oven-sh/bun/pull/47025 fixes it), `undefined` when `css` has none of it:
 *
 * - It removes a rule when a later one in the same list has the same selector and "the same properties", and to it every custom
 *   property and every property it has no type for (`z-index`, `cursor`, …) is the same one. It also removes the second of two
 *   `@supports` blocks in a row with one condition. Neither comparison crosses an `@media` block, so the later rule is put in one
 *   that always matches, which a minified build prints as the rule alone. `all,all` is a query no stylesheet has, so Bun never joins it to another.
 * - It writes `width < X` as `max-width: X - .001px`, which Chrome and, for a length in px, Bun's own rounding match at X too.
 */
export function keepCssRules(css: string): string | undefined {
  const edits: Edit[] = []
  const root: Block = { start: 0, prelude: "", rules: ruleList(false), filled: true, hasBlocks: false }
  const blocks: Block[] = []
  let block = root
  let start = 0
  let parens = 0

  const read = (end: number): string => {
    const raw = css.slice(start, end)
    const text = (raw.includes("/*") ? raw.replace(COMMENT, "") : raw).trim()
    if (/[<>]/.test(text) && MEDIA_QUERY.test(text)) {
      const ranged = strictRanges(raw)
      if (ranged !== raw) edits.push({ start, end, text: ranged })
    }
    return text
  }

  const separate = ({ start: from, prelude, list, hasBlocks }: Block, end: number): void => {
    if (!list) return
    const key = prelude.replace(/[\s"'&]/g, "").toLowerCase()
    let wrap = false
    if (key.startsWith("@")) {
      list.mergeable = undefined
      if (key.startsWith("@supports")) {
        wrap = list.supports === key
        list.supports = wrap ? undefined : key
      }
    } else {
      // Bun may split a list and compare the parts, so each selector counts alone.
      const selectors = key.replaceAll("::", ":").split(",")
      wrap = (list.mergeable !== key || hasBlocks) && selectors.some((selector) => list.selectors.has(selector))
      if (!wrap) for (const selector of selectors) list.selectors.add(selector)
      list.mergeable = !wrap && !hasBlocks && !list.nested && PLAIN.test(key) ? key : undefined
    }
    if (!wrap) return
    list.selectors.clear()
    edits.push({ start: from, end: from, text: "@media all,all{" }, { start: end, end, text: "}" })
  }

  for (const match of css.matchAll(TOKEN)) {
    const token = match[0]
    const at = match.index
    if (token === "(") parens++
    else if (token === ")") parens = Math.max(0, parens - 1)
    else if (parens > 0) continue
    else if (token === ";") {
      if (read(at)) block.filled = true
      start = at + 1
    } else if (token === "{") {
      const prelude = read(at)
      const list = prelude.startsWith("--") ? undefined : block.rules
      let rules: RuleList | undefined
      if (list && /^@media\b/i.test(prelude)) {
        const query = prelude.replace(/\s/g, "").toLowerCase()
        rules = list.media.get(query) ?? ruleList(list.nested)
        list.media.set(query, rules)
      } else if (list && (!prelude.startsWith("@") || RULE_LIST.test(prelude)))
        rules = ruleList(list.nested || !prelude.startsWith("@"))
      blocks.push(block)
      block = { start, prelude, list, rules, filled: !rules, hasBlocks: false }
      start = at + 1
    } else if (token === "}" && blocks.length) {
      if (read(at)) block.filled = true
      start = at + 1
      const closed = block
      block = blocks.pop()!
      if (!closed.filled) continue
      block.filled = true
      block.hasBlocks = true
      separate(closed, start)
    }
  }
  return edits.length ? applyEdits(css, edits) : undefined
}

/** The last transform of every stylesheet, whatever wrote it: the next reader is Bun's CSS parser. */
export const cssRulesStep: ChainStep = {
  name: "hamur:css-rules",
  files: /\.css$/,
  sees: (path) => STYLES.test(path),
  transform: (code, { loader }) => (loader === "css" ? keepCssRules(code) : undefined),
}
