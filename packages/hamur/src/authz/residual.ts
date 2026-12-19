import type { LikePart } from "./lexer.ts"
import type { Expr, HeadScope, Policy, ScopeTarget } from "./parse.ts"
import type { CedarType, ResolvedEntityType } from "./validate.ts"
import { CedarSet, formatUid, kindOf, type EntityRef, type Value } from "./values.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2460 } from "../shared/diagnostics/server/HAMUR_E2460.ts"

export type Comparison = "=" | "<" | "<=" | ">" | ">="

/**
 * What is left of a policy once everything but the resource is known. It is true, false or, where the policy errs, null.
 * An entity is written as its id, its type being the attribute's.
 */
export type Condition =
  /** `undefined`: known only when a request runs; the build's check sees it. */
  | { readonly kind: "const"; readonly value: boolean | null | undefined }
  | { readonly kind: "and" | "or"; readonly left: Condition; readonly right: Condition }
  | { readonly kind: "not"; readonly operand: Condition }
  | { readonly kind: "if"; readonly test: Condition; readonly then: Condition; readonly else: Condition }
  | { readonly kind: "has" | "true"; readonly attr: string }
  | { readonly kind: "compare"; readonly attr: string; readonly op: Comparison; readonly value: string | bigint }
  /** The attribute is one of the values. */
  | { readonly kind: "one"; readonly attr: string; readonly values: ReadonlyArray<string | bigint> }
  | { readonly kind: "like"; readonly attr: string; readonly pattern: readonly LikePart[] }
  /** The set holds one of the values; with `null`, it holds anything. */
  | { readonly kind: "some"; readonly attr: string; readonly values: ReadonlyArray<string | bigint> | null }
  /** The resource is one of these, or is in one of these. */
  | { readonly kind: "id"; readonly ids: readonly string[] }
  | { readonly kind: "in"; readonly type: string; readonly ids: readonly string[] }

export interface ResourceAttribute {
  readonly type: CedarType
  readonly required: boolean
  /** A set whose members are rows of a join table. */
  readonly joined: boolean
}

/** An expression that does not read the resource; the build knows no `value`. */
export type Known = { readonly kind: "known"; readonly value?: Value } | { readonly kind: "error" }

/** What is known beside the resource. */
export interface Facts {
  readonly resource: ResolvedEntityType
  /** Whether the principal and action scopes match. */
  scope(policy: Policy): boolean | undefined
  known(expr: Expr): Known
  /** The entity and all its ancestors. */
  lineage(uid: EntityRef): Iterable<EntityRef>
  /** `undefined` for an attribute no resource has. */
  attribute(name: string): ResourceAttribute | undefined
  /** Whether SQL finds every ancestor of this type. */
  reaches(type: string): boolean
}

/** The policy reads the resource in a way the translation table does not have. */
export class NoSqlForm extends Error {}

type Term =
  | Known
  | { readonly kind: "resource" }
  | { readonly kind: "attr"; readonly name: string; readonly attribute: ResourceAttribute }
  | { readonly kind: "condition"; readonly condition: Condition }

const ERROR: Known = { kind: "error" }
const FLIPPED: Record<string, Comparison> = { "<": ">", "<=": ">=", ">": "<", ">=": "<=" }
const IDENTIFIER = /^[_a-zA-Z][_a-zA-Z0-9]*$/

const fixed = (value: boolean | null | undefined): Condition => ({ kind: "const", value })
const isFixed = (condition: Condition, ...values: Array<boolean | null>) =>
  condition.kind === "const" && condition.value !== undefined && values.includes(condition.value)

function not(operand: Condition): Condition {
  if (operand.kind !== "const") return { kind: "not", operand }
  return typeof operand.value === "boolean" ? fixed(!operand.value) : operand
}

function readsResource(node: unknown): boolean {
  if (typeof node !== "object" || node === null) return false
  const { kind, name } = node as { kind?: unknown; name?: unknown }
  return (kind === "var" && name === "resource") || Object.values(node).some(readsResource)
}

function shown(expr: Expr): string {
  switch (expr.kind) {
    case "var":
      return expr.name
    case "entity":
      return formatUid(expr)
    case "bool":
    case "long":
      return String(expr.value)
    case "string":
      return JSON.stringify(expr.value)
    case "get":
      return `${shown(expr.target)}${IDENTIFIER.test(expr.attr) ? `.${expr.attr}` : `[${JSON.stringify(expr.attr)}]`}`
    case "has":
      return `${shown(expr.target)} has ${IDENTIFIER.test(expr.attr) ? expr.attr : JSON.stringify(expr.attr)}`
    case "like":
      return `${shown(expr.target)} like "…"`
    case "is":
      return `${shown(expr.target)} is ${expr.type}${expr.in ? ` in ${shown(expr.in)}` : ""}`
    case "binary":
      return `${shown(expr.left)} ${expr.op} ${shown(expr.right)}`
    case "neg":
      return `-${shown(expr.operand)}`
    case "method":
      return `${shown(expr.target)}.${expr.name}(${expr.args.length ? "…" : ""})`
    case "call":
      return `${expr.name}(…)`
    case "set":
      return "[…]"
    case "record":
      return "{…}"
    default:
      return "(…)"
  }
}

/** The condition on the resource alone under which `policy` is satisfied; throws `NoSqlForm` outside the translation table. */
export function residual(policy: Policy, facts: Facts): Condition {
  const { resource } = facts
  const refuse = (text: string): never => {
    throw new NoSqlForm(text)
  }

  const sequence = (kind: "and" | "or", left: Condition, right: () => Condition): Condition => {
    const decides = kind === "or"
    if (isFixed(left, decides, null)) return left
    if (isFixed(left, !decides)) return right()
    return { kind, left, right: right() }
  }

  /** `value` where the attribute is there, an error where it is not. */
  const present = ({ name, attribute }: Extract<Term, { kind: "attr" }>, value: boolean): Condition =>
    attribute.required || attribute.joined
      ? fixed(value)
      : { kind: "if", test: { kind: "has", attr: name }, then: fixed(value), else: fixed(null) }

  const within = (value: Value | undefined, text: () => string): Condition => {
    if (value === undefined) return fixed(undefined)
    const targets = value instanceof CedarSet ? [...value] : [value]
    if (targets.some((target) => kindOf(target) !== "entity")) return fixed(null)
    return (targets as EntityRef[]).reduce<Condition>(
      (found, entity) =>
        sequence("or", found, () =>
          facts.reaches(entity.type) ? { kind: "in", type: entity.type, ids: [entity.id] } : refuse(text()),
        ),
      fixed(false),
    )
  }

  const members = (element: CedarType, values: Iterable<Value>): Array<string | bigint> =>
    [...values].flatMap((value): Array<string | bigint> => {
      if (element.kind === "string") return typeof value === "string" ? [value] : []
      if (element.kind === "long") return typeof value === "bigint" ? [value] : []
      const uid = kindOf(value) === "entity" ? (value as EntityRef) : undefined
      return element.kind === "entity" && uid?.type === element.name ? [uid.id] : []
    })

  const elementOf = (term: Term): CedarType | undefined => {
    if (term.kind !== "attr" || !term.attribute.joined || term.attribute.type.kind !== "set") return undefined
    const { element } = term.attribute.type
    return ["string", "long", "entity"].includes(element.kind) ? element : undefined
  }

  const some = (attr: string, values: Array<string | bigint>): Condition =>
    values.length ? { kind: "some", attr, values } : fixed(false)

  const equal = (expr: Expr, left: Term, right: Term): Condition => {
    const [subject, other] = left.kind === "known" ? [right, left] : [left, right]
    if (other.kind !== "known") return refuse(shown(expr))
    const { value } = other
    if (subject.kind === "resource") {
      if (value === undefined) return fixed(undefined)
      const uid = kindOf(value) === "entity" ? (value as EntityRef) : undefined
      return uid?.type === resource.name ? { kind: "id", ids: [uid.id] } : fixed(false)
    }
    if (subject.kind !== "attr") return refuse(shown(expr))
    const { type } = subject.attribute
    if (type.kind === "bool") {
      if (value === undefined) return fixed(undefined)
      const is: Condition = { kind: "true", attr: subject.name }
      return typeof value !== "boolean" ? present(subject, false) : value ? is : not(is)
    }
    if (type.kind !== "string" && type.kind !== "long" && type.kind !== "entity") return refuse(shown(expr))
    if (value === undefined) return fixed(undefined)
    const [own] = members(type, [value])
    return own === undefined ? present(subject, false) : { kind: "compare", attr: subject.name, op: "=", value: own }
  }

  const binary = (expr: Extract<Expr, { kind: "binary" }>): Condition => {
    if (expr.op === "+" || expr.op === "-" || expr.op === "*") return refuse(shown(expr))
    const left = term(expr.left)
    if (left.kind === "error") return fixed(null)
    const right = term(expr.right)
    if (right.kind === "error") return fixed(null)
    if (expr.op === "==") return equal(expr, left, right)
    if (expr.op === "!=") return not(equal(expr, left, right))
    if (expr.op === "in") {
      if (left.kind === "resource" && right.kind === "known") return within(right.value, () => shown(expr))
      const element = elementOf(right)
      if (left.kind !== "known" || right.kind !== "attr" || element?.kind !== "entity") return refuse(shown(expr))
      if (left.value === undefined) return fixed(undefined)
      if (kindOf(left.value) !== "entity") return fixed(null)
      return some(right.name, members(element, facts.lineage(left.value as EntityRef)))
    }
    const [subject, other, op] = left.kind === "known" ? [right, left, FLIPPED[expr.op]!] : [left, right, expr.op]
    if (subject.kind !== "attr" || other.kind !== "known" || subject.attribute.type.kind !== "long")
      return refuse(shown(expr))
    if (other.value === undefined) return fixed(undefined)
    return typeof other.value === "bigint"
      ? { kind: "compare", attr: subject.name, op, value: other.value }
      : fixed(null)
  }

  /** `[…].contains(resource.a)`, the list known: `resource.a` is one of its members. */
  const listed = (expr: Extract<Expr, { kind: "method" }>, list: Value | undefined): Condition => {
    const argument = term(expr.args[0]!)
    if (argument.kind === "error") return fixed(null)
    if (argument.kind !== "attr" && argument.kind !== "resource") return refuse(shown(expr))
    if (list === undefined) return equal(expr, argument, { kind: "known" })
    if (!(list instanceof CedarSet)) return fixed(null)
    if (argument.kind === "resource") {
      const ids = members({ kind: "entity", name: resource.name }, list) as string[]
      return ids.length ? { kind: "id", ids } : fixed(false)
    }
    const { type } = argument.attribute
    if (type.kind === "string" || type.kind === "long" || type.kind === "entity") {
      const values = members(type, list)
      return values.length ? { kind: "one", attr: argument.name, values } : present(argument, false)
    }
    const [first = present(argument, false), ...rest] = [...list].map((value) =>
      equal(expr, argument, { kind: "known", value }),
    )
    return rest.reduce((found, condition) => sequence("or", found, () => condition), first)
  }

  const method = (expr: Extract<Expr, { kind: "method" }>): Condition => {
    const target = term(expr.target)
    if (target.kind === "error") return fixed(null)
    if (target.kind === "known" && expr.name === "contains") return listed(expr, target.value)
    const element = elementOf(target)
    if (target.kind !== "attr" || !element) return refuse(shown(expr))
    if (expr.name === "isEmpty") return not({ kind: "some", attr: target.name, values: null })
    if ((expr.name !== "contains" && expr.name !== "containsAny") || readsResource(expr.args[0]))
      return refuse(shown(expr))
    const argument = facts.known(expr.args[0]!)
    if (argument.kind === "error") return fixed(null)
    const { value } = argument
    if (value === undefined) return fixed(undefined)
    if (expr.name === "contains") return some(target.name, members(element, [value]))
    return value instanceof CedarSet ? some(target.name, members(element, value)) : fixed(null)
  }

  const term = (expr: Expr): Term => {
    if (!readsResource(expr)) return facts.known(expr)
    const as = (condition: Condition): Term => ({ kind: "condition", condition })
    switch (expr.kind) {
      case "var":
        return { kind: "resource" }
      case "get": {
        const target = term(expr.target)
        if (target.kind === "error") return target
        if (target.kind !== "resource") return refuse(shown(expr))
        const attribute = facts.attribute(expr.attr)
        return attribute ? { kind: "attr", name: expr.attr, attribute } : ERROR
      }
      case "has": {
        const target = term(expr.target)
        if (target.kind === "error") return target
        if (target.kind !== "resource") return refuse(shown(expr))
        const attribute = facts.attribute(expr.attr)
        return as(attribute && !attribute.joined ? { kind: "has", attr: expr.attr } : fixed(attribute !== undefined))
      }
      case "if": {
        const test = condition(expr.test)
        if (isFixed(test, null)) return ERROR
        if (isFixed(test, true, false)) return term(isFixed(test, true) ? expr.then : expr.else)
        return as({ kind: "if", test, then: condition(expr.then), else: condition(expr.else) })
      }
      case "and":
      case "or":
        return as(sequence(expr.kind, condition(expr.left), () => condition(expr.right)))
      case "not":
        return as(not(condition(expr.operand)))
      case "binary":
        return as(binary(expr))
      case "like": {
        const target = term(expr.target)
        if (target.kind === "error") return target
        if (target.kind !== "attr" || target.attribute.type.kind !== "string") return refuse(shown(expr))
        // SQLite's GLOB reads a pattern only up to a NUL.
        if (expr.pattern.some((part) => part.kind !== "wildcard" && part.text.includes("\0")))
          return refuse(shown(expr))
        return as({ kind: "like", attr: target.name, pattern: expr.pattern })
      }
      case "is": {
        const target = term(expr.target)
        if (target.kind === "error") return target
        if (target.kind !== "resource") return refuse(shown(expr))
        if (expr.type !== resource.name) return as(fixed(false))
        if (!expr.in) return as(fixed(true))
        if (readsResource(expr.in)) return refuse(shown(expr))
        const parent = facts.known(expr.in)
        return parent.kind === "error" ? parent : as(within(parent.value, () => shown(expr)))
      }
      case "method":
        return as(method(expr))
      default:
        return refuse(shown(expr))
    }
  }

  const condition = (expr: Expr): Condition => {
    const found = term(expr)
    if (found.kind === "condition") return found.condition
    if (found.kind === "known" && (found.value === undefined || typeof found.value === "boolean"))
      return fixed(found.value)
    if (found.kind === "attr" && found.attribute.type.kind === "bool") return { kind: "true", attr: found.name }
    return fixed(null)
  }

  const head = (scope: HeadScope): Condition => {
    const inside = (target: ScopeTarget) => {
      if (target.kind === "slot") throw new DiagnosticError(HAMUR_E2460, { name: target.name })
      return within({ type: target.type, id: target.id }, () => `resource in ${formatUid(target)}`)
    }
    switch (scope.kind) {
      case "any":
        return fixed(true)
      case "eq":
        if (scope.entity.kind === "slot") throw new DiagnosticError(HAMUR_E2460, { name: scope.entity.name })
        return scope.entity.type === resource.name ? { kind: "id", ids: [scope.entity.id] } : fixed(false)
      case "in":
        return inside(scope.entity)
      case "is":
        if (scope.type !== resource.name) return fixed(false)
        return scope.in ? inside(scope.in) : fixed(true)
    }
  }

  return policy.conditions.reduce(
    (found, { kind, body }) => sequence("and", found, () => (kind === "when" ? condition(body) : not(condition(body)))),
    sequence("and", fixed(facts.scope(policy)), () => head(policy.resource)),
  )
}

/** The first use of the resource in `policy` that has no SQL form, as far as the schema tells. */
export function withoutSqlForm(policy: Policy, resource: ResolvedEntityType): string | undefined {
  try {
    // A slot's value is a link's, known only when a request runs.
    const linked: Policy = policy.template ? { ...policy, resource: { kind: "any", loc: policy.loc } } : policy
    residual(linked, {
      resource,
      scope: () => undefined,
      known: () => ({ kind: "known" }),
      lineage: () => [],
      attribute(name) {
        const attribute = resource.attributes.get(name)
        return attribute && { ...attribute, joined: attribute.type.kind === "set" }
      },
      reaches: () => true,
    })
    return undefined
  } catch (error) {
    if (error instanceof NoSqlForm) return error.message
    throw error
  }
}
