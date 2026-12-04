type Part = string | { id: string }

type Token =
  | { type: "text" | "open" | "close" | "brace-open" | "brace-close" | "semicolon" | "colon"; text: string }
  | { type: "string"; text: string }
  | { type: "url"; text: string; url: string }
  | { type: "function" | "hash" | "at"; text: string; name: string }

const IDENT = /-{0,2}[A-Za-z_\u0080-￿][\w\u0080-￿-]*/y
const PUNCTUATION: Record<string, Token["type"]> = {
  "{": "brace-open",
  "}": "brace-close",
  ";": "semicolon",
  ":": "colon",
  "(": "open",
  "[": "open",
  ")": "close",
  "]": "close",
}
const COLOR_FUNCTIONS = new Set(["rgb", "rgba", "hsl", "hsla"])
const TRANSFORM_FUNCTIONS = new Set([
  "matrix",
  "translate",
  "translatex",
  "translatey",
  "scale",
  "scalex",
  "scaley",
  "rotate",
  "skewx",
  "skewy",
])
/** SVG's presentation properties; a `style` declaration of any other property is dropped. */
const STYLE_PROPERTIES = new Set([
  "alignment-baseline",
  "baseline-shift",
  "clip-path",
  "clip-rule",
  "color",
  "color-interpolation",
  "color-interpolation-filters",
  "display",
  "dominant-baseline",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "flood-color",
  "flood-opacity",
  "font",
  "font-family",
  "font-size",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  "image-rendering",
  "isolation",
  "letter-spacing",
  "lighting-color",
  "marker",
  "marker-end",
  "marker-mid",
  "marker-start",
  "mask",
  "mask-type",
  "mix-blend-mode",
  "opacity",
  "paint-order",
  "shape-rendering",
  "stop-color",
  "stop-opacity",
  "stroke",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke-width",
  "text-anchor",
  "text-decoration",
  "text-rendering",
  "transform",
  "transform-origin",
  "vector-effect",
  "visibility",
  "word-spacing",
])

function readString(css: string, start: number): number | undefined {
  const quote = css[start]
  for (let at = start + 1; at < css.length; at++) {
    const char = css[at]
    if (char === quote) return at + 1
    // CSS also ends a string at \r and \f, so any control character could close it where this lexer would not.
    if (char === "\\" || /[\u0000-\u001f\u007f]/.test(char!)) return undefined
  }
  return undefined
}

/** Undefined for any escape, which could spell `url(` or `@import` another way. */
function lex(css: string): Token[] | undefined {
  const tokens: Token[] = []
  const text = (value: string) => {
    const last = tokens.at(-1)
    if (last?.type === "text") last.text += value
    else tokens.push({ type: "text", text: value })
  }
  let at = 0
  while (at < css.length) {
    const char = css[at]!
    if (char === "\\") return undefined
    if (css.startsWith("/*", at)) {
      const end = css.indexOf("*/", at + 2)
      if (end === -1) return undefined
      text(" ")
      at = end + 2
    } else if (char === '"' || char === "'") {
      const end = readString(css, at)
      if (end === undefined) return undefined
      tokens.push({ type: "string", text: css.slice(at, end) })
      at = end
    } else if (char === "#" || char === "@") {
      IDENT.lastIndex = at + 1
      const name = IDENT.exec(css)?.[0]
      if (name) tokens.push({ type: char === "#" ? "hash" : "at", text: char + name, name })
      else text(char)
      at += 1 + (name?.length ?? 0)
    } else if (PUNCTUATION[char]) {
      tokens.push({ type: PUNCTUATION[char]!, text: char } as Token)
      at++
    } else {
      IDENT.lastIndex = at
      const name = IDENT.exec(css)?.[0]
      if (!name) {
        text(char)
        at++
      } else if (css[at + name.length] !== "(") {
        text(name)
        at += name.length
      } else if (name.toLowerCase() !== "url") {
        tokens.push({ type: "function", text: `${name}(`, name: name.toLowerCase() })
        at += name.length + 1
      } else {
        let end = at + 4
        while (/\s/.test(css[end] ?? "")) end++
        let url: string
        if (css[end] === '"' || css[end] === "'") {
          const close = readString(css, end)
          if (close === undefined) return undefined
          url = css.slice(end + 1, close - 1)
          end = close
          while (/\s/.test(css[end] ?? "")) end++
        } else {
          const close = css.indexOf(")", end)
          if (close === -1) return undefined
          url = css.slice(end, close).trim()
          if (/["'(\s]/.test(url)) return undefined
          end = close
        }
        if (css[end] !== ")") return undefined
        tokens.push({ type: "url", text: css.slice(at, end + 1), url })
        at = end + 1
      }
    }
  }
  return tokens
}

/**
 * Undefined unless the value is plain: no `<`, `&` or escape, no block or at-rule, and no function but `url(#id)` of an id the file
 * defines (written back unquoted), a colour
 * function without functions in it and, for a transform, the transform functions.
 */
export function cssValue(value: string, ids: Set<string>, transform: boolean): Part[] | undefined {
  if (/[<&]/.test(value)) return undefined
  const tokens = lex(value)
  if (!tokens) return undefined
  const out: Part[] = []
  const open: Array<"function" | "group"> = []
  for (const token of tokens) {
    if (open.includes("function") && token.type !== "text" && token.type !== "close") return undefined
    switch (token.type) {
      case "brace-open":
      case "brace-close":
      case "at":
        return undefined
      case "open":
        open.push("group")
        out.push(token.text)
        break
      case "close":
        if (!open.pop()) return undefined
        out.push(token.text)
        break
      case "function":
        if (!COLOR_FUNCTIONS.has(token.name) && !(transform && TRANSFORM_FUNCTIONS.has(token.name))) return undefined
        open.push("function")
        out.push(token.text)
        break
      case "url": {
        const id = /^#([\w.-]+)$/.exec(token.url)?.[1]
        if (id === undefined || !ids.has(id)) return undefined
        out.push("url(#", { id }, ")")
        break
      }
      default:
        out.push(token.text)
    }
  }
  return open.length ? undefined : out
}

const textOf = (tokens: Token[]) => tokens.map((token) => token.text).join("")

/** The declarations of SVG presentation properties whose value is plain and holds no `;`, without `!important`; an escape drops them all. */
export function styleAttribute(css: string, ids: Set<string>): Array<{ name: string; value: Part[] }> {
  const declarations: Token[][] = [[]]
  let depth = 0
  for (const token of lex(css) ?? []) {
    if (token.type === "open" || token.type === "function") depth++
    if (token.type === "close") depth--
    if (token.type === "semicolon" && depth === 0) declarations.push([])
    else declarations.at(-1)!.push(token)
  }
  const out: Array<{ name: string; value: Part[] }> = []
  for (const declaration of declarations) {
    const colon = declaration.findIndex((token) => token.type === "colon")
    if (colon === -1) continue
    const name = textOf(declaration.slice(0, colon)).trim().toLowerCase()
    const text = textOf(declaration.slice(colon + 1))
      .replace(/\s*!\s*important\s*$/i, "")
      .trim()
    if (!STYLE_PROPERTIES.has(name) || text === "" || text.includes(";")) continue
    const value = cssValue(text, ids, name === "transform")
    if (value) out.push({ name, value })
  }
  return out
}
