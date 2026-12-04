import {
  CedarSyntaxError,
  deepFreeze,
  describe,
  lex,
  RESERVED,
  unescape,
  type Lexer,
  type LikePart,
  type Loc,
  type Token,
} from "./lexer.ts"
import { wrongArity } from "./values.ts"

export { CedarSyntaxError, type LikePart, type Loc }

export interface Annotation {
  readonly key: string
  readonly value: string
  readonly loc: Loc
}

export interface EntityUid {
  readonly kind: "entity"
  readonly type: string
  readonly id: string
  readonly loc: Loc
}

export interface Slot {
  readonly kind: "slot"
  readonly name: "?principal" | "?resource"
  readonly loc: Loc
}

export type ScopeTarget = EntityUid | Slot

export type HeadScope =
  | { readonly kind: "any"; readonly loc: Loc }
  | { readonly kind: "eq"; readonly entity: ScopeTarget; readonly loc: Loc }
  | { readonly kind: "in"; readonly entity: ScopeTarget; readonly loc: Loc }
  | { readonly kind: "is"; readonly type: string; readonly in: ScopeTarget | null; readonly loc: Loc }

export type ActionScope =
  | { readonly kind: "any"; readonly loc: Loc }
  | { readonly kind: "eq"; readonly entity: EntityUid; readonly loc: Loc }
  | { readonly kind: "in"; readonly entities: readonly EntityUid[]; readonly loc: Loc }

export type BinaryOperator = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "+" | "-" | "*"

export type Variable = "principal" | "action" | "resource" | "context"

export type Expr =
  | { readonly kind: "bool"; readonly value: boolean; readonly loc: Loc }
  | { readonly kind: "long"; readonly value: bigint; readonly loc: Loc }
  | { readonly kind: "string"; readonly value: string; readonly loc: Loc }
  | EntityUid
  | { readonly kind: "var"; readonly name: Variable; readonly loc: Loc }
  | { readonly kind: "if"; readonly test: Expr; readonly then: Expr; readonly else: Expr; readonly loc: Loc }
  | { readonly kind: "and" | "or"; readonly left: Expr; readonly right: Expr; readonly loc: Loc }
  | { readonly kind: "not" | "neg"; readonly operand: Expr; readonly loc: Loc }
  | {
      readonly kind: "binary"
      readonly op: BinaryOperator
      readonly left: Expr
      readonly right: Expr
      readonly loc: Loc
    }
  | { readonly kind: "has"; readonly target: Expr; readonly attr: string; readonly loc: Loc }
  | { readonly kind: "like"; readonly target: Expr; readonly pattern: readonly LikePart[]; readonly loc: Loc }
  | { readonly kind: "is"; readonly target: Expr; readonly type: string; readonly in: Expr | null; readonly loc: Loc }
  | { readonly kind: "get"; readonly target: Expr; readonly attr: string; readonly loc: Loc }
  | {
      readonly kind: "method"
      readonly target: Expr
      readonly name: string
      readonly args: readonly Expr[]
      readonly loc: Loc
    }
  | { readonly kind: "call"; readonly name: string; readonly args: readonly Expr[]; readonly loc: Loc }
  | { readonly kind: "set"; readonly elements: readonly Expr[]; readonly loc: Loc }
  | { readonly kind: "record"; readonly entries: readonly RecordEntry[]; readonly loc: Loc }

export interface RecordEntry {
  readonly key: string
  readonly value: Expr
  readonly loc: Loc
}

export interface Condition {
  readonly kind: "when" | "unless"
  readonly body: Expr
  readonly loc: Loc
}

export interface Policy {
  readonly kind: "policy"
  readonly effect: "permit" | "forbid"
  readonly annotations: readonly Annotation[]
  readonly principal: HeadScope
  readonly action: ActionScope
  readonly resource: HeadScope
  readonly conditions: readonly Condition[]
  readonly template: boolean
  readonly loc: Loc
}

export const EXTENSION_FUNCTIONS: ReadonlyMap<string, number> = new Map([
  ["decimal", 1],
  ["ip", 1],
  ["datetime", 1],
  ["duration", 1],
])

export const BUILTIN_METHODS: ReadonlySet<string> = new Set([
  "contains",
  "containsAll",
  "containsAny",
  "isEmpty",
  "getTag",
  "hasTag",
])

export const METHODS: ReadonlyMap<string, number> = new Map([
  ["contains", 1],
  ["containsAll", 1],
  ["containsAny", 1],
  ["isEmpty", 0],
  ["getTag", 1],
  ["hasTag", 1],
  ["lessThan", 1],
  ["lessThanOrEqual", 1],
  ["greaterThan", 1],
  ["greaterThanOrEqual", 1],
  ["isIpv4", 0],
  ["isIpv6", 0],
  ["isLoopback", 0],
  ["isMulticast", 0],
  ["isInRange", 1],
  ["offset", 1],
  ["durationSince", 1],
  ["toDate", 0],
  ["toTime", 0],
  ["toMilliseconds", 0],
  ["toSeconds", 0],
  ["toMinutes", 0],
  ["toHours", 0],
  ["toDays", 0],
])

export function methodArityError(name: string, count: number): string | null {
  const arity = METHODS.get(name)!
  const variadic = name === "isInRange"
  return count === arity || (variadic && count > arity) ? null : wrongArity(name, arity, count, variadic)
}

const VARIABLES: ReadonlySet<string> = new Set(["principal", "action", "resource", "context"])
const RELATIONS: ReadonlySet<string> = new Set(["==", "!=", "<", "<=", ">", ">=", "in"])
const CHAINED: ReadonlySet<string> = new Set([...RELATIONS, "=", "has", "like", "is"])
const LONG_MAX = 2n ** 63n - 1n

export function parsePolicies(source: string, file: string): readonly Policy[] {
  const lexer = lex(source, file, "policy")
  const parser = createParser(lexer)
  const policies: Policy[] = []
  while (parser.peek().kind !== "eof") policies.push(parser.policy())
  return deepFreeze(policies)
}

export interface TokenStream {
  readonly lexer: Lexer
  peek(offset?: number): Token
  next(): Token
  at(text: string): boolean
  expect(text: string, context: string): Token
  fail(token: Token, reason: string): never
  name(context: string): Token
  path(context: string): string
  string(context: string): string
}

export function createStream(lexer: Lexer): TokenStream {
  const tokens = lexer.tokens
  let index = 0
  const peek = (offset = 0) => tokens[Math.min(index + offset, tokens.length - 1)]!
  const next = () => tokens[index < tokens.length - 1 ? index++ : index]!
  const at = (text: string) => {
    const token = peek()
    return (token.kind === "punct" || token.kind === "ident") && token.text === text
  }
  const fail = (token: Token, reason: string): never => {
    throw new CedarSyntaxError(token.loc, reason)
  }
  const expect = (text: string, context: string) => {
    if (!at(text))
      fail(peek(), `expected ${JSON.stringify(text)}${context ? ` ${context}` : ""}, found ${describe(peek())}`)
    return next()
  }
  const name = (context: string) => {
    const token = peek()
    if (token.kind !== "ident") fail(token, `expected a name ${context}, found ${describe(token)}`)
    if (RESERVED.has(token.text)) fail(token, `expected a name ${context}, found ${describe(token)}, a reserved word`)
    return next()
  }
  const path = (context: string) => {
    let text = name(context).text
    while (at("::") && peek(1).kind === "ident") {
      next()
      text += `::${name(`after "::"`).text}`
    }
    return text
  }
  const string = (context: string) => {
    const token = peek()
    if (token.kind !== "string") fail(token, `expected a string ${context}, found ${describe(token)}`)
    return unescape(next(), lexer, false)
  }
  return { lexer, peek, next, at, expect, fail, name, path, string }
}

export function parseAnnotations(stream: TokenStream): Annotation[] {
  const annotations: Annotation[] = []
  while (stream.at("@")) {
    const start = stream.next()
    const key = stream.peek()
    if (key.kind !== "ident") stream.fail(key, `expected an annotation name after "@", found ${describe(key)}`)
    stream.next()
    let value = ""
    if (stream.at("(")) {
      stream.next()
      value = stream.string(`as the value of @${key.text}`)
      stream.expect(")", `after the value of @${key.text}`)
    }
    if (annotations.some((annotation) => annotation.key === key.text))
      stream.fail(start, `annotation @${key.text} is given twice`)
    annotations.push({ key: key.text, value, loc: start.loc })
  }
  return annotations
}

function createParser(lexer: Lexer) {
  const stream = createStream(lexer)
  const { peek, next, at, expect, fail } = stream

  const policy = (): Policy => {
    const annotations = parseAnnotations(stream)
    const effect = peek()
    if (effect.kind !== "ident" || (effect.text !== "permit" && effect.text !== "forbid"))
      fail(effect, `expected "permit" or "forbid", found ${describe(effect)}`)
    next()
    expect("(", `after "${effect.text}"`)
    const principal = headScope("principal")
    expect(",", "after the principal scope")
    const action = actionScope()
    expect(",", "after the action scope")
    const resource = headScope("resource")
    expect(")", "after the resource scope")
    const conditions: Condition[] = []
    while (at("when") || at("unless")) {
      const keyword = next()
      expect("{", `after "${keyword.text}"`)
      const body = expr()
      expect("}", `to close the ${keyword.text} clause`)
      conditions.push({ kind: keyword.text as "when" | "unless", body, loc: keyword.loc })
    }
    if (!at(";")) fail(peek(), `expected "when", "unless" or ";", found ${describe(peek())}`)
    next()
    const template = isSlot(principal) || isSlot(resource)
    return {
      kind: "policy",
      effect: effect.text as "permit" | "forbid",
      annotations,
      principal,
      action,
      resource,
      conditions,
      template,
      loc: (annotations[0] ?? effect).loc,
    }
  }

  const isSlot = (scope: HeadScope) =>
    (scope.kind === "is" ? scope.in : scope.kind === "any" ? null : scope.entity)?.kind === "slot"

  const variable = (name: Variable) => {
    const token = peek()
    if (token.kind !== "ident" || token.text !== name) fail(token, `expected "${name}", found ${describe(token)}`)
    return next()
  }

  const headScope = (name: "principal" | "resource"): HeadScope => {
    const { loc } = variable(name)
    if (at("==")) {
      next()
      return { kind: "eq", entity: scopeTarget(name, `after "=="`), loc }
    }
    if (at("is")) {
      next()
      const type = stream.path(`after "is"`)
      if (!at("in")) return { kind: "is", type, in: null, loc }
      next()
      return { kind: "is", type, in: scopeTarget(name, `after "in"`), loc }
    }
    if (at("in")) {
      next()
      return { kind: "in", entity: scopeTarget(name, `after "in"`), loc }
    }
    return { kind: "any", loc }
  }

  const slotMisplaced = (token: Token, where: string): never => {
    if (token.text === "?principal" || token.text === "?resource")
      fail(token, `the slot ${token.text} may appear only in the ${token.text.slice(1)} scope${where}`)
    return fail(token, `unknown slot ${JSON.stringify(token.text)}; Cedar's slots are ?principal and ?resource`)
  }

  const scopeTarget = (name: "principal" | "resource", context: string): ScopeTarget => {
    const token = peek()
    if (token.kind === "slot") {
      if (token.text !== `?${name}`) slotMisplaced(token, "")
      next()
      return { kind: "slot", name: token.text as Slot["name"], loc: token.loc }
    }
    return entityUid(context)
  }

  const entityUid = (context: string): EntityUid => {
    const token = peek()
    if (token.kind === "slot") slotMisplaced(token, "")
    const type = stream.path(context)
    expect("::", `and an entity id after "${type}"`)
    const id = stream.string(`as the id of a ${type}`)
    return { kind: "entity", type, id, loc: token.loc }
  }

  const actionUid = (context: string) => {
    const uid = entityUid(context)
    if (uid.type !== "Action" && !uid.type.endsWith("::Action"))
      throw new CedarSyntaxError(
        uid.loc,
        `the action scope names ${uid.type}::${JSON.stringify(uid.id)}, which is not an action; an action's type is Action`,
      )
    return uid
  }

  const actionScope = (): ActionScope => {
    const { loc } = variable("action")
    if (at("==")) {
      next()
      return { kind: "eq", entity: actionUid(`after "=="`), loc }
    }
    if (at("in")) {
      next()
      if (!at("[")) return { kind: "in", entities: [actionUid(`after "in"`)], loc }
      next()
      const entities = list("]", () => actionUid(`in the action list`), "to close the action list")
      return { kind: "in", entities, loc }
    }
    if (at("is")) fail(peek(), `the action scope takes "==" or "in", found "is"`)
    return { kind: "any", loc }
  }

  const list = <T>(close: string, item: () => T, context: string): T[] => {
    const items: T[] = []
    while (!at(close)) {
      items.push(item())
      if (!at(",")) break
      next()
    }
    expect(close, context)
    return items
  }

  const expr = (): Expr => {
    if (at("if")) {
      const { loc } = next()
      const test = expr()
      expect("then", `after the condition of "if"`)
      const then = expr()
      expect("else", `after the "then" branch`)
      return { kind: "if", test, then, else: expr(), loc }
    }
    return or()
  }

  const or = (): Expr => {
    let left = and()
    while (at("||")) {
      next()
      left = { kind: "or", left, right: and(), loc: left.loc }
    }
    return left
  }

  const and = (): Expr => {
    let left = relation()
    while (at("&&")) {
      next()
      left = { kind: "and", left, right: relation(), loc: left.loc }
    }
    return left
  }

  const relation = (): Expr => {
    const left = add()
    const token = peek()
    let node: Expr
    if (token.kind === "punct" && token.text === "=") fail(token, `"=" is not an operator in Cedar; use "=="`)
    if ((token.kind === "punct" || token.kind === "ident") && RELATIONS.has(token.text)) {
      next()
      node = { kind: "binary", op: token.text as BinaryOperator, left, right: add(), loc: left.loc }
    } else if (at("has")) {
      next()
      node = has(left)
    } else if (at("like")) {
      next()
      const pattern = peek()
      if (pattern.kind !== "string") fail(pattern, `expected a string pattern after "like", found ${describe(pattern)}`)
      node = { kind: "like", target: left, pattern: unescape(next(), lexer, true), loc: left.loc }
    } else if (at("is")) {
      next()
      const type = stream.path(`after "is"`)
      let inExpr: Expr | null = null
      if (at("in")) {
        next()
        inExpr = add()
      }
      node = { kind: "is", target: left, type, in: inExpr, loc: left.loc }
    } else return left
    const after = peek()
    if ((after.kind === "punct" || after.kind === "ident") && CHAINED.has(after.text))
      fail(after, `comparisons do not chain; wrap one in parentheses, found ${describe(after)}`)
    return node
  }

  const has = (target: Expr): Expr => {
    const token = peek()
    if (token.kind === "string") return { kind: "has", target, attr: unescape(next(), lexer, false), loc: target.loc }
    if (token.kind !== "ident") fail(token, `expected an attribute name after "has", found ${describe(token)}`)
    const path = [next().text]
    while (at(".")) {
      next()
      const part = peek()
      if (part.kind !== "ident") fail(part, `expected an attribute name after ".", found ${describe(part)}`)
      path.push(next().text)
    }
    let node: Expr = { kind: "has", target, attr: path[0]!, loc: target.loc }
    let reached: Expr = target
    for (let i = 1; i < path.length; i++) {
      reached = { kind: "get", target: reached, attr: path[i - 1]!, loc: target.loc }
      const right: Expr = { kind: "has", target: reached, attr: path[i]!, loc: target.loc }
      node = { kind: "and", left: node, right, loc: target.loc }
    }
    return node
  }

  const add = (): Expr => {
    let left = mult()
    while (at("+") || at("-")) {
      const op = next().text as "+" | "-"
      left = { kind: "binary", op, left, right: mult(), loc: left.loc }
    }
    return left
  }

  const mult = (): Expr => {
    let left = unary()
    for (;;) {
      if (at("/") || at("%")) fail(peek(), `${describe(peek())} is not an operator in Cedar`)
      if (!at("*")) return left
      next()
      left = { kind: "binary", op: "*", left, right: unary(), loc: left.loc }
    }
  }

  const unary = (): Expr => {
    const first = peek()
    const op = first.kind === "punct" && (first.text === "!" || first.text === "-") ? first.text : null
    if (!op) return member()
    let count = 0
    while (at(op)) {
      next()
      count++
    }
    if (count > 4) fail(first, `more than four ${JSON.stringify(op)} in a row`)
    let operand: Expr
    const literal = peek()
    if (op === "-" && literal.kind === "number" && ![".", "["].includes(peek(1).text)) {
      next()
      operand = { kind: "long", value: long(literal, first, true), loc: first.loc }
      count--
    } else operand = member()
    for (let i = 0; i < count; i++) operand = { kind: op === "!" ? "not" : "neg", operand, loc: first.loc }
    return operand
  }

  const long = (token: Token, at: Token, negative: boolean) => {
    const value = BigInt(token.text)
    if (value > (negative ? LONG_MAX + 1n : LONG_MAX))
      fail(at, `the Long literal ${negative ? "-" : ""}${token.text} does not fit in 64 bits`)
    return negative ? -value : value
  }

  const member = (): Expr => {
    let node = primary()
    for (;;) {
      if (at(".")) {
        next()
        const name = peek()
        if (name.kind !== "ident") fail(name, `expected an attribute or method name after ".", found ${describe(name)}`)
        next()
        if (!at("(")) {
          node = { kind: "get", target: node, attr: name.text, loc: node.loc }
          continue
        }
        if (!METHODS.has(name.text)) fail(name, `unknown method ${JSON.stringify(name.text)}`)
        next()
        const args = list(")", expr, `to close the arguments of ${name.text}`)
        const arityError = BUILTIN_METHODS.has(name.text) ? methodArityError(name.text, args.length) : null
        if (arityError) fail(name, arityError)
        node = { kind: "method", target: node, name: name.text, args, loc: node.loc }
        continue
      }
      if (at("[")) {
        next()
        const attr = stream.string(`inside "[ ]"`)
        expect("]", `after the attribute name`)
        node = { kind: "get", target: node, attr, loc: node.loc }
        continue
      }
      return node
    }
  }

  const primary = (): Expr => {
    const token = peek()
    switch (token.kind) {
      case "number":
        next()
        return { kind: "long", value: long(token, token, false), loc: token.loc }
      case "string":
        next()
        return { kind: "string", value: unescape(token, lexer, false), loc: token.loc }
      case "slot":
        return slotMisplaced(token, ", not in a condition")
      case "punct":
        if (token.text === "(") {
          next()
          const inner = expr()
          expect(")", "to close the parenthesis")
          return inner
        }
        if (token.text === "[") {
          next()
          return { kind: "set", elements: list("]", expr, `to close the set`), loc: token.loc }
        }
        if (token.text === "{") {
          next()
          return record(token)
        }
        break
      case "ident":
        if (token.text === "true" || token.text === "false") {
          next()
          return { kind: "bool", value: token.text === "true", loc: token.loc }
        }
        if (RESERVED.has(token.text)) break
        if (VARIABLES.has(token.text) && !(peek(1).kind === "punct" && peek(1).text === "::")) {
          next()
          return { kind: "var", name: token.text as Variable, loc: token.loc }
        }
        return named(token)
    }
    return fail(token, `expected an expression, found ${describe(token)}`)
  }

  const named = (token: Token): Expr => {
    const path = stream.path("")
    if (at("::") && peek(1).kind === "string") {
      next()
      return { kind: "entity", type: path, id: unescape(next(), lexer, false), loc: token.loc }
    }
    if (at("(")) {
      const arity = EXTENSION_FUNCTIONS.get(path)
      if (arity === undefined)
        fail(
          token,
          `unknown extension function ${JSON.stringify(path)}; Cedar's are ${[...EXTENSION_FUNCTIONS.keys()].join(", ")}`,
        )
      next()
      const args = list(")", expr, `to close the arguments of ${path}`)
      return { kind: "call", name: path, args, loc: token.loc }
    }
    if (at("::")) return fail(peek(1), `expected a name or an entity id after "::", found ${describe(peek(1))}`)
    return fail(
      token,
      path.includes("::")
        ? `expected "::" and an entity id after "${path}", found ${describe(peek())}`
        : `${JSON.stringify(path)} is not a variable; Cedar's are principal, action, resource and context`,
    )
  }

  const record = (open: Token): Expr => {
    const entries = list(
      "}",
      (): RecordEntry => {
        const key = peek()
        if (key.kind !== "ident" && key.kind !== "string") fail(key, `expected a record key, found ${describe(key)}`)
        next()
        const name = key.kind === "string" ? unescape(key, lexer, false) : key.text
        expect(":", `after the record key`)
        return { key: name, value: expr(), loc: key.loc }
      },
      "to close the record",
    )
    const seen = new Set<string>()
    for (const entry of entries) {
      if (seen.has(entry.key))
        throw new CedarSyntaxError(entry.loc, `key ${JSON.stringify(entry.key)} is given twice in the record`)
      seen.add(entry.key)
    }
    return { kind: "record", entries, loc: open.loc }
  }

  return { peek, policy }
}
