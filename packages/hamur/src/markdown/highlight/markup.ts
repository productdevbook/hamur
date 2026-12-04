import { tokenizeCss } from "./css.ts"
import { tokenizeJson } from "./json.ts"
import { tokenizeScript, type ScriptDialect } from "./script.ts"
import { isLetter, isSpace, Tokens } from "./tokens.ts"

/** `vue` reads `{{ … }}` and directive values as script; `svelte` reads `{ … }` and its block tags. */
export type MarkupFlavour = "html" | "vue" | "svelte"

type Embedded = { kind: "script"; dialect: ScriptDialect } | { kind: "json" } | { kind: "css" } | { kind: "text" }

const RAW_TEXT = new Set(["script", "style", "textarea", "title"])
const isTagName = (char: string | undefined): boolean =>
  isLetter(char) ||
  (char !== undefined && ((char >= "0" && char <= "9") || char === "-" || char === ":" || char === "." || char === "_"))
const isAttributeName = (char: string | undefined): boolean =>
  char !== undefined && !isSpace(char) && !"\"'>/=".includes(char)
const isEntity = (char: string | undefined): boolean =>
  isLetter(char) || (char !== undefined && ((char >= "0" && char <= "9") || char === "#"))
const JS: ScriptDialect = { ts: false, jsx: false }

/** HTML, and the templates of Vue and Svelte: `<script>` and `<style>` bodies go to the script and CSS scanners. */
export function tokenizeMarkup(code: string, flavour: MarkupFlavour, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  while (i < length) {
    const char = code[i]!
    if (code.startsWith("<!--", i)) {
      const close = code.indexOf("-->", i + 4)
      const at = close === -1 ? length : close + 3
      out.push("comment", code.slice(i, at))
      i = at
    } else if (char === "<" && code[i + 1] === "!") {
      const close = code.indexOf(">", i)
      const at = close === -1 ? length : close + 1
      out.push("meta", code.slice(i, at))
      i = at
    } else if (char === "<" && (isLetter(code[i + 1]) || (code[i + 1] === "/" && isLetter(code[i + 2])))) {
      i = tag(code, i, flavour, out)
    } else if (char === "&" && isEntity(code[i + 1])) {
      let at = i + 1
      while (at - i < 32 && isEntity(code[at])) at++
      if (code[at] === ";") out.push("constant", code.slice(i, at + 1))
      else out.push(undefined, code.slice(i, at))
      i = code[at] === ";" ? at + 1 : at
    } else if (flavour === "vue" && char === "{" && code[i + 1] === "{") {
      const close = code.indexOf("}}", i + 2)
      const end = close === -1 ? length : close
      out.push("punctuation", "{{")
      tokenizeScript(code.slice(i + 2, end), JS, out)
      if (close !== -1) out.push("punctuation", "}}")
      i = close === -1 ? length : close + 2
    } else if (flavour === "svelte" && char === "{") {
      i = svelteExpression(code, i, out)
    } else {
      let at = i + 1
      while (at < length && code[at] !== "<" && code[at] !== "&" && !(flavour !== "html" && code[at] === "{")) at++
      out.push(undefined, code.slice(i, at))
      i = at
    }
  }
  return out
}

/** One tag from its `<` to its `>`, then the raw text of `script`, `style`, `textarea` and `title` up to the closing tag. */
function tag(code: string, from: number, flavour: MarkupFlavour, out: Tokens): number {
  const length = code.length
  const closing = code[from + 1] === "/"
  let i = from + (closing ? 2 : 1)
  out.push("punctuation", closing ? "</" : "<")
  let at = i
  while (isTagName(code[at])) at++
  const name = code.slice(i, at).toLowerCase()
  out.push("tag", code.slice(i, at))
  i = at
  const attributes: Record<string, string> = {}
  let attribute: string | undefined
  while (i < length) {
    const char = code[i]!
    if (char === ">" || (char === "/" && code[i + 1] === ">")) {
      const end = char === ">" ? 1 : 2
      out.push("punctuation", code.slice(i, i + end))
      i += end
      if (closing || end === 2 || !RAW_TEXT.has(name)) return i
      const close = closingTag(code, i, name)
      embed(code.slice(i, close), embedded(name, attributes, flavour), out)
      return close
    }
    at = i + 1
    if (isSpace(char)) {
      while (isSpace(code[at])) at++
      out.push(undefined, code.slice(i, at))
    } else if (char === "=") {
      out.push("operator", char)
    } else if (char === '"' || char === "'") {
      const close = code.indexOf(char, i + 1)
      at = close === -1 ? length : close + 1
      const inner = code.slice(i + 1, close === -1 ? length : close)
      if (attribute !== undefined) attributes[attribute.toLowerCase()] = inner
      if (attribute !== undefined && scriptAttribute(attribute, flavour)) {
        out.push("string", char)
        tokenizeScript(inner, JS, out)
        if (close !== -1) out.push("string", char)
      } else {
        out.push("string", code.slice(i, at))
      }
      attribute = undefined
    } else if (flavour === "svelte" && char === "{") {
      at = svelteExpression(code, i, out)
      attribute = undefined
    } else if (isAttributeName(char)) {
      while (isAttributeName(code[at])) at++
      const text = code.slice(i, at)
      if (attribute !== undefined && code[i - 1] === "=") {
        attributes[attribute.toLowerCase()] = text
        out.push("string", text)
        attribute = undefined
      } else {
        attribute = text
        out.push("attribute", text)
      }
    } else {
      out.push(undefined, char)
    }
    i = at
  }
  return i
}

/** The index of `</name` (any case) at or after `from`, or the end of the code. */
function closingTag(code: string, from: number, name: string): number {
  for (let at = code.indexOf("</", from); at !== -1; at = code.indexOf("</", at + 2)) {
    if (code.slice(at + 2, at + 2 + name.length).toLowerCase() === name && !isTagName(code[at + 2 + name.length]))
      return at
  }
  return code.length
}

function embedded(name: string, attributes: Record<string, string>, flavour: MarkupFlavour): Embedded {
  const lang = (attributes.lang ?? "").toLowerCase()
  const type = (attributes.type ?? "").toLowerCase()
  if (name === "style") return { kind: "css" }
  if (name !== "script") return { kind: "text" }
  if (lang === "ts" || lang === "typescript") return { kind: "script", dialect: { ts: true, jsx: false } }
  if (lang === "tsx") return { kind: "script", dialect: { ts: true, jsx: true } }
  if (lang === "jsx") return { kind: "script", dialect: { ts: false, jsx: true } }
  if (
    type === "application/json" ||
    type === "importmap" ||
    type === "application/ld+json" ||
    type === "speculationrules"
  )
    return { kind: "json" }
  if (
    flavour === "html" &&
    type !== "" &&
    type !== "module" &&
    type !== "text/javascript" &&
    type !== "application/javascript"
  )
    return { kind: "text" }
  return { kind: "script", dialect: JS }
}

function embed(code: string, as: Embedded, out: Tokens): void {
  if (as.kind === "script") tokenizeScript(code, as.dialect, out)
  else if (as.kind === "json") tokenizeJson(code, out)
  else if (as.kind === "css") tokenizeCss(code, out)
  else out.push(undefined, code)
}

/** `v-if`, `:prop`, `@event` and `#slot` values are script. */
function scriptAttribute(name: string, flavour: MarkupFlavour): boolean {
  return (
    flavour === "vue" && (name.startsWith("v-") || name.startsWith(":") || name.startsWith("@") || name.startsWith("#"))
  )
}

/** A Svelte `{…}` from its `{` to the matching `}`: `#if`, `:else`, `/if` and `@html` are keywords, the rest is script. */
function svelteExpression(code: string, from: number, out: Tokens): number {
  const length = code.length
  let at = from + 1
  let depth = 0
  while (at < length) {
    const char = code[at]!
    if (char === '"' || char === "'" || char === "`") {
      const close = code.indexOf(char, at + 1)
      at = close === -1 ? length : close + 1
      continue
    }
    if (char === "{") depth++
    else if (char === "}") {
      if (depth === 0) break
      depth--
    }
    at++
  }
  out.push("punctuation", "{")
  let inner = from + 1
  if ("#:/@".includes(code[inner] ?? " ")) {
    let word = inner + 1
    while (isLetter(code[word])) word++
    out.push("keyword", code.slice(inner, word))
    inner = word
  }
  tokenizeScript(code.slice(inner, at), JS, out)
  if (at < length) out.push("punctuation", "}")
  return Math.min(at + 1, length)
}
