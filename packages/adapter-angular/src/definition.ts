import { DiagnosticError } from "hamur/kit"
import { HAMUR_E4609 } from "./diagnostics/HAMUR_E4609.ts"

/** What a client-only or server-only component's wrapper copies from the real component: its selectors (as the compiler wrote them) and the public names of its inputs. */
export interface ComponentDefinition {
  /** The text of the `selectors` array, valid JSON. */
  selectors: string
  inputs: string[]
}

const QUOTES = new Set(['"', "'", "`"])
const OPENERS = new Set(["{", "[", "("])
const CLOSERS = new Set(["}", "]", ")"])

function endOfString(text: string, start: number): number {
  const quote = text[start]
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] === "\\") i++
    else if (text[i] === quote) return i + 1
  }
  return text.length
}

function skipComment(text: string, at: number): number | undefined {
  if (text[at] !== "/") return undefined
  if (text[at + 1] === "/") {
    const end = text.indexOf("\n", at)
    return end === -1 ? text.length : end
  }
  if (text[at + 1] === "*") {
    const end = text.indexOf("*/", at + 2)
    return end === -1 ? text.length : end + 2
  }
  return undefined
}

/** The index of the first `,` or closing bracket at depth 0 from `from`: the end of an expression inside a literal. */
function endOfExpression(text: string, from: number): number {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    const char = text[i]!
    if (QUOTES.has(char)) i = endOfString(text, i) - 1
    else if (skipComment(text, i) !== undefined) i = skipComment(text, i)! - 1
    else if (OPENERS.has(char)) depth++
    else if (CLOSERS.has(char)) {
      if (depth === 0) return i
      depth--
    } else if (char === "," && depth === 0) return i
  }
  return text.length
}

/** The index after the bracket that closes the one at `open`. */
function endOfLiteral(text: string, open: number): number {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const char = text[i]!
    if (QUOTES.has(char)) i = endOfString(text, i) - 1
    else if (skipComment(text, i) !== undefined) i = skipComment(text, i)! - 1
    else if (OPENERS.has(char)) depth++
    else if (CLOSERS.has(char) && --depth === 0) return i + 1
  }
  return text.length
}

/** The top-level `key: value` entries of the object literal `object` (its text, braces included). */
function entriesOf(object: string): Array<[string, string]> {
  const found: Array<[string, string]> = []
  let i = 1
  while (i < object.length) {
    while (i < object.length && /[\s,]/.test(object[i]!)) i++
    if (object[i] === "}" || i >= object.length) break
    const comment = skipComment(object, i)
    if (comment !== undefined) {
      i = comment
      continue
    }
    let key: string
    if (QUOTES.has(object[i]!)) {
      const end = endOfString(object, i)
      key = object.slice(i + 1, end - 1)
      i = end
    } else {
      const match = /^[\w$]+/.exec(object.slice(i))
      if (!match) break
      key = match[0]
      i += key.length
    }
    while (/\s/.test(object[i] ?? "")) i++
    if (object[i] !== ":") {
      i = endOfExpression(object, i)
      continue
    }
    const end = endOfExpression(object, i + 1)
    found.push([key, object.slice(i + 1, end).trim()])
    i = end
  }
  return found
}

const FIRST_STRING = /"((?:[^"\\]|\\.)*)"/

/**
 * The selectors and the public input names of the first component the compiler defined in `code`, the JavaScript the
 * Angular program emitted for a file. `undefined` when `code` defines no component.
 */
export function readDefinition(code: string): ComponentDefinition | undefined {
  const call = code.indexOf("ɵɵdefineComponent(")
  if (call === -1) return undefined
  const open = code.indexOf("{", call)
  if (open === -1) return undefined
  const entries = new Map(entriesOf(code.slice(open, endOfLiteral(code, open))))
  const selectors = entries.get("selectors")
  if (selectors === undefined) return undefined
  const inputs = entries.get("inputs")
  const names =
    inputs === undefined
      ? []
      : entriesOf(inputs).map(([key, value]) => {
          if (value.startsWith('"')) return JSON.parse(value) as string
          const first = FIRST_STRING.exec(value)
          return first ? (JSON.parse(`"${first[1]}"`) as string) : key
        })
  JSON.parse(selectors)
  return { selectors, inputs: names }
}

/** The `selector` of a component from its compiled `selectors`: an element name, attributes and classes, one selector for each list. */
export function selectorOf(selectors: string): string {
  const lists = JSON.parse(selectors) as Array<Array<string | number>>
  return lists
    .map(([tag, ...rest]) => {
      let text = String(tag)
      for (let i = 0; i < rest.length; i += 2) {
        const name = rest[i]
        if (name === 8) {
          for (const name of rest.slice(i + 1)) text += `.${String(name)}`
          break
        }
        if (typeof name !== "string") throw new DiagnosticError(HAMUR_E4609, { selectors })
        const value = rest[i + 1]
        text += value === "" ? `[${name}]` : `[${name}=${JSON.stringify(String(value))}]`
      }
      return text
    })
    .join(", ")
}
