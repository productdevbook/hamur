import type { MdElement, MdNode } from "../ast.ts"

/** The token kinds; each is written as `class="tok-<kind>"`. */
export type TokenKind =
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "function"
  | "type"
  | "variable"
  | "property"
  | "operator"
  | "punctuation"
  | "tag"
  | "attribute"
  | "regexp"
  | "constant"
  | "builtin"
  | "meta"

export interface Token {
  kind: TokenKind | undefined
  text: string
}

/** The token list a scanner appends to; adjacent text of one kind is one token. */
export class Tokens {
  readonly list: Token[] = []

  push(kind: TokenKind | undefined, text: string): void {
    if (text === "") return
    const last = this.list.at(-1)
    if (last && last.kind === kind) last.text += text
    else this.list.push({ kind, text })
  }
}

/** `code.indexOf` that remembers its last answer per needle, so searches that start later and fail or hit the same place never rescan. */
export function finder(code: string): (needle: string, from: number) => number {
  const seen = new Map<string, { from: number; at: number }>()
  return (needle, from) => {
    const last = seen.get(needle)
    if (last && from >= last.from && (last.at === -1 || from <= last.at)) return last.at
    const at = code.indexOf(needle, from)
    seen.set(needle, { from, at })
    return at
  }
}

export const isSpace = (char: string | undefined): boolean =>
  char === " " || char === "\t" || char === "\n" || char === "\r" || char === "\f"
export const isDigit = (char: string | undefined): boolean => char !== undefined && char >= "0" && char <= "9"
export const isLetter = (char: string | undefined): boolean =>
  char !== undefined && ((char >= "a" && char <= "z") || (char >= "A" && char <= "Z"))

/** Each line as `["span", { class: "line" }, …tokens]`, lines joined by `"\n"`, so the text of the result is `code`. */
export function toLines(tokens: readonly Token[], code: string, classes?: ReadonlyArray<string | undefined>): MdNode[] {
  const out: MdNode[] = []
  let number = 0
  const open = (): MdElement => {
    const extra = classes?.[number]
    return ["span", { class: extra ? `line ${extra}` : "line" }]
  }
  let line = open()
  const add = (kind: Token["kind"], text: string): void => {
    if (text === "") return
    if (kind !== undefined) return void line.push(["span", { class: `tok-${kind}` }, text])
    const last = line.at(-1)
    if (line.length > 2 && typeof last === "string") line[line.length - 1] = last + text
    else line.push(text)
  }
  for (const { kind, text } of tokens) {
    let from = 0
    for (let index = text.indexOf("\n"); index !== -1; index = text.indexOf("\n", from)) {
      add(kind, text.slice(from, index))
      out.push(line, "\n")
      number++
      line = open()
      from = index + 1
    }
    add(kind, text.slice(from))
  }
  if (!code.endsWith("\n") && code !== "") out.push(line)
  return out
}
