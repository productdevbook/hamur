import { MessageSyntaxError } from "./parse.ts"

export interface Literal {
  kind: "literal"
  value: string
}
export interface Variable {
  kind: "variable"
  name: string
  at: number
}
export interface Option {
  name: string
  value: Literal | Variable
  at: number
}
export interface Call {
  name: string
  at: number
  options: Option[]
}
export interface Expression {
  operand?: Literal | Variable
  call?: Call
  at: number
}
export type Part =
  | { type: "text"; value: string }
  | { type: "expression"; expression: Expression }
  | { type: "markup"; kind: "open" | "close" | "standalone"; name: string }
export interface Declaration {
  input: boolean
  name: string
  expression: Expression
  at: number
}
export interface Variant {
  keys: (string | null)[]
  parts: Part[]
  at: number
}
export interface Matcher {
  at: number
  selectors: { name: string; at: number }[]
  variants: Variant[]
}
export interface Message {
  declarations: Declaration[]
  parts: Part[]
  matcher?: Matcher
}

const NUMBER_OPTIONS = [
  "select",
  "signDisplay",
  "useGrouping",
  "minimumIntegerDigits",
  "minimumFractionDigits",
  "maximumFractionDigits",
  "minimumSignificantDigits",
  "maximumSignificantDigits",
  "trailingZeroDisplay",
  "roundingPriority",
  "roundingIncrement",
  "roundingMode",
]
const INTEGER_OPTIONS = ["select", "signDisplay", "useGrouping", "minimumIntegerDigits", "maximumSignificantDigits"]
export const FUNCTIONS: Record<string, readonly string[]> = {
  string: [],
  number: NUMBER_OPTIONS,
  integer: INTEGER_OPTIONS,
  datetime: ["dateFields", "dateLength", "timePrecision", "timeZoneStyle", "timeZone", "hour12", "calendar"],
  date: ["fields", "length", "timeZone", "calendar"],
  time: ["precision", "timeZoneStyle", "timeZone", "hour12", "calendar"],
}

const isBidi = (c: number) => c === 0x61c || c === 0x200e || c === 0x200f || (c >= 0x2066 && c <= 0x2069)
const isWs = (c: number) => c === 0x20 || c === 0x09 || c === 0x0d || c === 0x0a || c === 0x3000

function isNameStart(c: number): boolean {
  if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || c === 0x2b || c === 0x5f) return true
  if (c < 0xa1 || c > 0x10ffff) return false
  if (c === 0x61c || c === 0x1680 || c === 0x3000 || c === 0x205f) return false
  if (
    (c >= 0x2000 && c <= 0x200a) ||
    (c >= 0x200e && c <= 0x200f) ||
    (c >= 0x2028 && c <= 0x202f) ||
    (c >= 0x2066 && c <= 0x2069)
  )
    return false
  if ((c >= 0xd800 && c <= 0xdfff) || (c >= 0xfdd0 && c <= 0xfdef)) return false
  return (c & 0xffff) < 0xfffe
}
const isNameChar = (c: number) => isNameStart(c) || (c >= 0x30 && c <= 0x39) || c === 0x2d || c === 0x2e

class Parser {
  i = 0
  ws = false

  constructor(readonly src: string) {}

  fail(reason: string, at = this.i): never {
    throw new MessageSyntaxError(at, reason)
  }

  cp(at = this.i): number {
    return this.src.codePointAt(at) ?? -1
  }

  at(text: string): boolean {
    return this.src.startsWith(text, this.i)
  }

  o(): void {
    for (;;) {
      const c = this.cp()
      if (c === -1 || !(isWs(c) || isBidi(c))) return
      this.i++
    }
  }

  s(): boolean {
    let j = this.i
    while (isBidi(this.cp(j))) j++
    if (!isWs(this.cp(j))) return false
    this.i = j + 1
    this.o()
    return true
  }

  sep(): void {
    this.ws = this.s()
    if (!this.ws) this.o()
  }

  textChar(c: number): void {
    if (c === 0) this.fail("a NUL character is not allowed")
    if (c >= 0xd800 && c <= 0xdfff) this.fail("an unpaired surrogate is not allowed")
  }

  message(): Message {
    this.o()
    if (!this.at(".") && !this.at("{{")) {
      this.i = 0
      return { declarations: [], parts: this.pattern(false) }
    }
    const declarations: Declaration[] = []
    for (;;) {
      const at = this.i
      if (this.at(".input")) {
        this.i += 6
        this.o()
        const expression = this.expression()
        const operand = expression.operand
        if (operand?.kind !== "variable") this.fail(".input needs a variable such as {$count :number}", expression.at)
        declarations.push({ input: true, name: operand.name, expression, at })
      } else if (this.at(".local")) {
        this.i += 6
        if (!this.s()) this.fail("expected whitespace after .local")
        if (this.src[this.i] !== "$") this.fail("expected a variable such as $count")
        const variable = this.variable()
        this.o()
        if (this.src[this.i] !== "=") this.fail("expected = after the variable")
        this.i++
        this.o()
        declarations.push({ input: false, name: variable.name, expression: this.expression(), at })
      } else break
      this.o()
    }
    let parts: Part[] = []
    let matcher: Matcher | undefined
    if (this.at("{{")) parts = this.quotedPattern()
    else if (this.at(".match")) matcher = this.matcher()
    else if (this.at("."))
      this.fail('unknown keyword "' + (/^\.[^\s{|}]*/.exec(this.src.slice(this.i))?.[0] ?? ".") + '"')
    else this.fail("expected a quoted pattern {{…}} or .match")
    this.o()
    if (this.i < this.src.length) this.fail("unexpected content after the message")
    return { declarations, parts, ...(matcher ? { matcher } : {}) }
  }

  quotedPattern(): Part[] {
    this.i += 2
    const parts = this.pattern(true)
    this.i += 2
    return parts
  }

  matcher(): Matcher {
    const at = this.i
    this.i += 6
    const selectors: Matcher["selectors"] = []
    for (;;) {
      if (!this.s()) this.fail("expected whitespace")
      if (this.src[this.i] !== "$") break
      const variable = this.variable()
      selectors.push({ name: variable.name, at: variable.at })
    }
    if (selectors.length === 0) this.fail("expected a selector such as $count")
    const variants: Variant[] = []
    for (;;) {
      const start = this.i
      const keys = [this.key()]
      for (;;) {
        const had = this.s()
        if (!had) this.o()
        if (this.at("{{")) break
        if (!had) this.fail("expected whitespace or {{")
        keys.push(this.key())
      }
      variants.push({ keys, parts: this.quotedPattern(), at: start })
      this.o()
      if (this.i >= this.src.length) break
    }
    return { at, selectors, variants }
  }

  key(): string | null {
    if (this.src[this.i] === "*") {
      this.i++
      return null
    }
    return this.literal("expected a variant key").value
  }

  pattern(quoted: boolean): Part[] {
    const parts: Part[] = []
    let text = ""
    const flush = () => {
      if (text) parts.push({ type: "text", value: text })
      text = ""
    }
    for (;;) {
      const c = this.cp()
      if (c === -1) {
        if (quoted) this.fail("expected }} to close the pattern")
        break
      }
      if (c === 0x7b) {
        flush()
        parts.push(this.placeholder())
      } else if (c === 0x7d) {
        if (quoted && this.at("}}")) break
        this.fail("unexpected }; write \\} for a brace in text")
      } else if (c === 0x5c) {
        text += this.escape()
      } else {
        this.textChar(c)
        text += String.fromCodePoint(c)
        this.i += c > 0xffff ? 2 : 1
      }
    }
    flush()
    return parts
  }

  escape(): string {
    const next = this.src[this.i + 1]
    if (next !== "\\" && next !== "{" && next !== "|" && next !== "}")
      this.fail("a backslash must be followed by \\, {, | or }")
    this.i += 2
    return next
  }

  placeholder(): Part {
    const at = this.i
    this.i++
    this.o()
    const c = this.src[this.i]
    if (c === "#" || c === "/") return this.markup(c)
    return { type: "expression", expression: this.expressionBody(at) }
  }

  expression(): Expression {
    const at = this.i
    if (this.src[this.i] !== "{") this.fail("expected {")
    this.i++
    this.o()
    return this.expressionBody(at)
  }

  expressionBody(at: number): Expression {
    const expression: Expression = { at }
    const c = this.src[this.i]
    if (c === "$") expression.operand = this.variable()
    else if (c === ":") expression.call = this.call()
    else expression.operand = this.literal("expected a literal, a variable, a function or markup")
    if (expression.operand) {
      this.sep()
      if (this.ws && this.src[this.i] === ":") expression.call = this.call()
    }
    while (this.ws && this.src[this.i] === "@") this.attribute()
    if (this.src[this.i] !== "}") this.fail("expected }")
    this.i++
    return expression
  }

  markup(kind: string): Part {
    this.i++
    const name = this.identifier()
    this.options()
    while (this.ws && this.src[this.i] === "@") this.attribute()
    let standalone = false
    if (kind === "#" && this.src[this.i] === "/") {
      standalone = true
      this.i++
      this.o()
    }
    if (this.src[this.i] !== "}") this.fail("expected }")
    this.i++
    return { type: "markup", kind: standalone ? "standalone" : kind === "#" ? "open" : "close", name }
  }

  call(): Call {
    const at = this.i
    this.i++
    const name = this.identifier()
    return { name, at, options: this.options() }
  }

  options(): Option[] {
    const options: Option[] = []
    for (;;) {
      this.sep()
      if (!this.ws || !isNameStart(this.cp())) return options
      const at = this.i
      const name = this.identifier()
      if (options.some((option) => option.name === name)) this.fail('duplicate option "' + name + '"', at)
      this.o()
      if (this.src[this.i] !== "=") this.fail("expected = after the option name")
      this.i++
      this.o()
      const value = this.src[this.i] === "$" ? this.variable() : this.literal("expected an option value")
      options.push({ name, value, at })
    }
  }

  attribute(): void {
    this.i++
    this.identifier()
    const save = this.i
    this.o()
    if (this.src[this.i] === "=") {
      this.i++
      this.o()
      this.literal("expected an attribute value")
    } else this.i = save
    this.sep()
  }

  variable(): Variable {
    const at = this.i
    this.i++
    return { kind: "variable", name: this.name().normalize("NFC"), at }
  }

  identifier(): string {
    let id = this.name()
    if (this.src[this.i] === ":") {
      this.i++
      id += ":" + this.name()
    }
    return id
  }

  name(): string {
    if (isBidi(this.cp())) this.i++
    if (!isNameStart(this.cp())) this.fail("expected a name")
    const start = this.i
    while (isNameChar(this.cp())) this.i += this.cp() > 0xffff ? 2 : 1
    const value = this.src.slice(start, this.i)
    if (isBidi(this.cp())) this.i++
    return value
  }

  literal(reason: string): Literal {
    if (this.src[this.i] === "|") return this.quoted()
    const start = this.i
    while (isNameChar(this.cp())) this.i += this.cp() > 0xffff ? 2 : 1
    if (this.i === start) this.fail(reason)
    return { kind: "literal", value: this.src.slice(start, this.i) }
  }

  quoted(): Literal {
    const open = this.i
    this.i++
    let value = ""
    for (;;) {
      const c = this.cp()
      if (c === -1) this.fail("unclosed |", open)
      if (c === 0x7c) break
      if (c === 0x5c) value += this.escape()
      else {
        this.textChar(c)
        value += String.fromCodePoint(c)
        this.i += c > 0xffff ? 2 : 1
      }
    }
    this.i++
    return { kind: "literal", value }
  }
}

function expressionsOf(parts: Part[]): Expression[] {
  return parts.flatMap((part) => (part.type === "expression" ? [part.expression] : []))
}

function check(message: Message): void {
  const declared = new Map<string, Declaration>()
  const seen = new Set<string>()
  for (const declaration of message.declarations) {
    const { name, expression } = declaration
    const refs = (expression.call?.options ?? []).flatMap((option) =>
      option.value.kind === "variable" ? [option.value.name] : [],
    )
    if (!declaration.input && expression.operand?.kind === "variable") refs.push(expression.operand.name)
    if (declared.has(name) || seen.has(name) || refs.includes(name))
      throw new MessageSyntaxError(
        declaration.at,
        "variable $" + name + " is declared twice or used before its declaration",
      )
    for (const ref of refs) seen.add(ref)
    declared.set(name, declaration)
  }
  const { matcher } = message
  if (matcher) {
    const annotated = (name: string): boolean => {
      const declaration = declared.get(name)
      if (!declaration) return false
      if (declaration.expression.call) return true
      const operand = declaration.expression.operand
      return !declaration.input && operand?.kind === "variable" && annotated(operand.name)
    }
    for (const selector of matcher.selectors) {
      if (!annotated(selector.name))
        throw new MessageSyntaxError(selector.at, ".match needs an annotated selector such as {$count :number}")
    }
    const ids = new Set<string>()
    for (const variant of matcher.variants) {
      if (variant.keys.length !== matcher.selectors.length) {
        throw new MessageSyntaxError(
          variant.at,
          "a variant has " + variant.keys.length + " keys but .match has " + matcher.selectors.length + " selectors",
        )
      }
      const id = JSON.stringify(variant.keys.map((key) => (key === null ? null : key.normalize("NFC"))))
      if (ids.has(id)) throw new MessageSyntaxError(variant.at, "two variants have the same keys")
      ids.add(id)
    }
    if (!matcher.variants.some((variant) => variant.keys.every((key) => key === null)))
      throw new MessageSyntaxError(matcher.at, ".match needs a variant whose keys are all *")
  }
  const all = [
    ...message.declarations.map((declaration) => declaration.expression),
    ...expressionsOf(message.parts),
    ...(matcher?.variants.flatMap((variant) => expressionsOf(variant.parts)) ?? []),
  ]
  for (const { call } of all) {
    if (call && !Object.hasOwn(FUNCTIONS, call.name))
      throw new MessageSyntaxError(call.at, "function :" + call.name + " is not supported")
  }
}

/** One MessageFormat 2 message, parsed and checked; throws `MessageSyntaxError` with the offset of the fault. */
export function parseMf2(source: string): Message {
  const message = new Parser(source).message()
  check(message)
  return message
}
