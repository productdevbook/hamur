import { callFunction, compareOrdered, EXTENSION_METHODS, typeMismatch } from "./extensions.ts"
import type { LikePart } from "./lexer.ts"
import {
  methodArityError,
  type BinaryOperator,
  type Expr,
  type HeadScope,
  type Policy,
  type ScopeTarget,
  type Variable,
} from "./parse.ts"
import {
  CedarEvaluationError,
  CedarSet,
  equals,
  fitsLong,
  formatUid,
  kindOf,
  uidKey,
  type CedarRecord,
  type EntityRef,
  type Value,
  type ValueKind,
} from "./values.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { fill } from "../shared/diagnostics/row.ts"
import { HAMUR_E2601 } from "../shared/diagnostics/server/HAMUR_E2601.ts"
import { HAMUR_E2600 } from "../shared/diagnostics/server/HAMUR_E2600.ts"

export interface Entity {
  readonly uid: EntityRef
  readonly attrs: CedarRecord
  readonly parents: readonly EntityRef[]
  readonly tags?: CedarRecord
}

export interface EntityStore {
  get(uid: EntityRef): Entity | undefined
}

export interface AuthzRequest {
  readonly principal: EntityRef
  readonly action: EntityRef
  readonly resource: EntityRef
  readonly context?: CedarRecord
}

export interface PolicyEntry {
  readonly id: string
  readonly policy: Policy
  readonly principal?: EntityRef
  readonly resource?: EntityRef
}

export interface AuthzError {
  readonly policy: string
  readonly message: string
  readonly entity?: EntityRef
}

export interface AuthzResult {
  readonly decision: "allow" | "deny"
  readonly determining: string[]
  readonly errors: AuthzError[]
}

export function createEntityStore(entities: Iterable<Entity>): EntityStore {
  const byKey = new Map<string, Entity>()
  for (const entity of entities) {
    const key = uidKey(entity.uid)
    if (byKey.has(key)) throw new DiagnosticError(HAMUR_E2600, { uid: formatUid(entity.uid) })
    byKey.set(key, entity)
  }
  return { get: (uid) => byKey.get(uidKey(uid)) }
}

const EMPTY_RECORD: CedarRecord = new Map()
const byId = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0)

export function evaluate(request: AuthzRequest, policies: Iterable<PolicyEntry>, entities: EntityStore): AuthzResult {
  const context = request.context ?? EMPTY_RECORD
  const ancestorsOf = new Map<string, Set<string>>()
  const permits = new Set<string>()
  const forbids = new Set<string>()
  /** By id: the links of one template share its id and its conditions. */
  const erred = new Map<string, AuthzError>()

  const ancestors = (uid: EntityRef): Set<string> => {
    const key = uidKey(uid)
    let found = ancestorsOf.get(key)
    if (found) return found
    found = new Set()
    const pending = [...(entities.get(uid)?.parents ?? [])]
    for (let parent = pending.pop(); parent; parent = pending.pop()) {
      const parentKey = uidKey(parent)
      if (found.has(parentKey)) continue
      found.add(parentKey)
      pending.push(...(entities.get(parent)?.parents ?? []))
    }
    ancestorsOf.set(key, found)
    return found
  }

  const asEntity = (value: Value, operation: string) => {
    if (kindOf(value) !== "entity") throw typeMismatch(operation, "an entity", value)
    return value as EntityRef
  }

  const expect = <T extends Value>(value: Value, kind: ValueKind, operation: string): T => {
    if (kindOf(value) !== kind) throw typeMismatch(operation, kind, value)
    return value as T
  }

  const isIn = (left: Value, right: Value): boolean => {
    const uid = asEntity(left, `"in"`)
    const kind = kindOf(right)
    let targets: EntityRef[]
    if (kind === "entity") targets = [right as EntityRef]
    else if (kind === "Set") targets = [...(right as CedarSet)].map((item) => asEntity(item, `"in" with a set`))
    else throw typeMismatch(`"in"`, "an entity or a set of entities", right)
    const key = uidKey(uid)
    return targets.some((target) => {
      const targetKey = uidKey(target)
      return targetKey === key || ancestors(uid).has(targetKey)
    })
  }

  const checkedLong = (value: bigint, text: () => string) => {
    if (!fitsLong(value)) throw new CedarEvaluationError(`Long overflow: ${text()} does not fit in 64 bits`)
    return value
  }

  const arithmetic = (op: "+" | "-" | "*", left: Value, right: Value) => {
    const a = expect<bigint>(left, "Long", `"${op}"`)
    const b = expect<bigint>(right, "Long", `"${op}"`)
    const result = op === "+" ? a + b : op === "-" ? a - b : a * b
    return checkedLong(result, () => `${a} ${op} ${b}`)
  }

  const attribute = (target: Value, attr: string): Value => {
    const kind = kindOf(target)
    if (kind === "Record") {
      const value = (target as CedarRecord).get(attr)
      if (value === undefined)
        throw new CedarEvaluationError(`attribute ${JSON.stringify(attr)} is missing from the record`)
      return value
    }
    if (kind !== "entity") throw typeMismatch(`.${attr}`, "an entity or a record", target)
    const uid = target as EntityRef
    const entity = entities.get(uid)
    if (!entity) throw new CedarEvaluationError(`entity ${formatUid(uid)} does not exist`, uid)
    const value = entity.attrs.get(attr)
    if (value === undefined) throw new CedarEvaluationError(`attribute ${JSON.stringify(attr)} is missing`, uid)
    return value
  }

  const hasAttribute = (target: Value, attr: string): boolean => {
    const kind = kindOf(target)
    if (kind === "Record") return (target as CedarRecord).has(attr)
    if (kind !== "entity") throw typeMismatch(`"has"`, "an entity or a record", target)
    return entities.get(target as EntityRef)?.attrs.has(attr) ?? false
  }

  const method = (name: string, target: Value, args: readonly Value[]): Value => {
    switch (name) {
      case "contains":
        return expect<CedarSet>(target, "Set", name).has(args[0]!)
      case "containsAll": {
        const set = expect<CedarSet>(target, "Set", name)
        const other = expect<CedarSet>(args[0]!, "Set", name)
        for (const key of other.keys()) if (!set.hasKey(key)) return false
        return true
      }
      case "containsAny": {
        const set = expect<CedarSet>(target, "Set", name)
        const other = expect<CedarSet>(args[0]!, "Set", name)
        for (const key of other.keys()) if (set.hasKey(key)) return true
        return false
      }
      case "isEmpty":
        return expect<CedarSet>(target, "Set", name).size === 0
      case "getTag":
      case "hasTag": {
        const uid = asEntity(target, name)
        const tag = expect<string>(args[0]!, "String", name)
        const entity = entities.get(uid)
        if (name === "hasTag") return entity?.tags?.has(tag) ?? false
        if (!entity) throw new CedarEvaluationError(`entity ${formatUid(uid)} does not exist`, uid)
        const value = entity.tags?.get(tag)
        if (value === undefined) throw new CedarEvaluationError(`tag ${JSON.stringify(tag)} is missing`, uid)
        return value
      }
    }
    const extension = EXTENSION_METHODS.get(name)
    if (!extension) throw new CedarEvaluationError(`unknown method ${name}`)
    const arityError = methodArityError(name, args.length)
    if (arityError) throw new CedarEvaluationError(arityError)
    return extension(target, args, name)
  }

  const evaluatePolicy = (entry: PolicyEntry): boolean => {
    const { policy } = entry
    const slot = (target: ScopeTarget): EntityRef => {
      if (target.kind === "entity") return target
      const value = target.name === "?principal" ? entry.principal : entry.resource
      if (!value) throw new CedarEvaluationError(fill(HAMUR_E2601.code, HAMUR_E2601.message, { name: target.name }))
      return value
    }
    const head = (scope: HeadScope, value: EntityRef): boolean => {
      switch (scope.kind) {
        case "any":
          return true
        case "eq":
          return equals(value, ref(slot(scope.entity)))
        case "in":
          return isIn(value, ref(slot(scope.entity)))
        case "is":
          return value.type === scope.type && (scope.in === null || isIn(value, ref(slot(scope.in))))
      }
    }
    if (!head(policy.principal, request.principal)) return false
    const action = policy.action
    if (action.kind === "eq" && !equals(request.action, ref(action.entity))) return false
    if (action.kind === "in" && !isIn(request.action, new CedarSet(action.entities.map(ref)))) return false
    if (!head(policy.resource, request.resource)) return false
    for (const condition of policy.conditions) {
      const value = expect<boolean>(interpret(condition.body), "Bool", `a "${condition.kind}" condition`)
      if (value !== (condition.kind === "when")) return false
    }
    return true
  }

  const binary = (op: BinaryOperator, left: Value, right: Value): Value => {
    switch (op) {
      case "==":
        return equals(left, right)
      case "!=":
        return !equals(left, right)
      case "<":
        return compareOrdered(left, right, `"<"`) < 0
      case "<=":
        return compareOrdered(left, right, `"<="`) <= 0
      case ">":
        return compareOrdered(left, right, `">"`) > 0
      case ">=":
        return compareOrdered(left, right, `">="`) >= 0
      case "in":
        return isIn(left, right)
      case "+":
      case "-":
      case "*":
        return arithmetic(op, left, right)
    }
  }

  const variable = (name: Variable): Value => (name === "context" ? context : request[name])

  const interpret = (expr: Expr): Value => {
    switch (expr.kind) {
      case "bool":
      case "long":
      case "string":
        return expr.value
      case "entity":
        return ref(expr)
      case "var":
        return variable(expr.name)
      case "if":
        return expect<boolean>(interpret(expr.test), "Bool", `the condition of "if"`)
          ? interpret(expr.then)
          : interpret(expr.else)
      case "and":
      case "or": {
        const operator = expr.kind === "and" ? `"&&"` : `"||"`
        const left = expect<boolean>(interpret(expr.left), "Bool", operator)
        if (left === (expr.kind === "or")) return left
        return expect<boolean>(interpret(expr.right), "Bool", operator)
      }
      case "not":
        return !expect<boolean>(interpret(expr.operand), "Bool", `"!"`)
      case "neg": {
        const value = expect<bigint>(interpret(expr.operand), "Long", `"-"`)
        return checkedLong(-value, () => `-(${value})`)
      }
      case "binary":
        return binary(expr.op, interpret(expr.left), interpret(expr.right))
      case "has":
        return hasAttribute(interpret(expr.target), expr.attr)
      case "get":
        return attribute(interpret(expr.target), expr.attr)
      case "like":
        return like(expect<string>(interpret(expr.target), "String", `"like"`), expr.pattern)
      case "is": {
        const target = asEntity(interpret(expr.target), `"is"`)
        if (target.type !== expr.type) return false
        return expr.in === null || isIn(target, interpret(expr.in))
      }
      case "method": {
        const target = interpret(expr.target)
        return method(expr.name, target, expr.args.map(interpret))
      }
      case "call":
        return callFunction(expr.name, expr.args.map(interpret))
      case "set":
        return new CedarSet(expr.elements.map(interpret))
      case "record":
        return new Map(expr.entries.map((entry) => [entry.key, interpret(entry.value)]))
    }
    throw new Error(`unknown expression ${(expr as Expr).kind}`)
  }

  for (const entry of policies) {
    let satisfied: boolean
    try {
      satisfied = evaluatePolicy(entry)
    } catch (error) {
      if (!(error instanceof CedarEvaluationError)) throw error
      erred.set(
        entry.id,
        error.entity
          ? { policy: entry.id, message: error.message, entity: error.entity }
          : { policy: entry.id, message: error.message },
      )
      continue
    }
    if (satisfied) (entry.policy.effect === "permit" ? permits : forbids).add(entry.id)
  }
  const errors = [...erred.values()].sort((left, right) => byId(left.policy, right.policy))
  if (forbids.size > 0) return { decision: "deny", determining: [...forbids].sort(byId), errors }
  if (permits.size > 0) return { decision: "allow", determining: [...permits].sort(byId), errors }
  return { decision: "deny", determining: [], errors }
}

const ref = (uid: EntityRef): EntityRef => ({ type: uid.type, id: uid.id })

function like(text: string, pattern: readonly LikePart[]): boolean {
  const chars = Array.from(text)
  const parts: (string | null)[] = []
  for (const part of pattern) {
    if (part.kind === "wildcard") parts.push(null)
    else parts.push(...Array.from(part.text))
  }
  let i = 0
  let j = 0
  let star = -1
  let resume = 0
  while (i < chars.length) {
    if (j < parts.length && parts[j] === null) {
      star = j++
      resume = i
    } else if (j < parts.length && parts[j] === chars[i]) {
      i++
      j++
    } else if (star !== -1) {
      j = star + 1
      i = ++resume
    } else return false
  }
  while (j < parts.length && parts[j] === null) j++
  return j === parts.length
}
