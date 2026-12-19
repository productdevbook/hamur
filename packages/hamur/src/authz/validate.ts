import { callFunction } from "./extensions.ts"
import {
  methodArityError,
  type ActionScope,
  type EntityUid,
  type Expr,
  type HeadScope,
  type Loc,
  type Policy,
} from "./parse.ts"
import type { ActionDecl, EntityDecl, Schema, SchemaType, TypeDecl } from "./schema.ts"
import { CedarEvaluationError, wrongArity } from "./values.ts"

export type ExtensionType = "decimal" | "ipaddr" | "datetime" | "duration"

export type CedarType =
  | { readonly kind: "bool"; readonly value: boolean | null }
  | { readonly kind: "long" }
  | { readonly kind: "string" }
  | { readonly kind: "set"; readonly element: CedarType }
  | { readonly kind: "record"; readonly attributes: ReadonlyMap<string, AttributeType> }
  | { readonly kind: "entity"; readonly name: string }
  | { readonly kind: "extension"; readonly name: ExtensionType }

export interface AttributeType {
  readonly type: CedarType
  readonly required: boolean
}

type RecordType = Extract<CedarType, { kind: "record" }>

export interface ResolvedEntityType {
  readonly name: string
  readonly attributes: ReadonlyMap<string, AttributeType>
  readonly ancestors: ReadonlySet<string>
  readonly tags: CedarType | null
  readonly enum: readonly string[] | null
}

export interface ResolvedAction {
  readonly uid: string
  readonly type: string
  readonly id: string
  readonly ancestors: ReadonlySet<string>
  readonly appliesTo: {
    readonly principals: readonly string[]
    readonly resources: readonly string[]
    readonly context: RecordType
  } | null
}

export interface ResolvedSchema {
  readonly entityTypes: ReadonlyMap<string, ResolvedEntityType>
  readonly actions: ReadonlyMap<string, ResolvedAction>
}

export class CedarValidationError extends Error {
  readonly file: string
  readonly line: number
  readonly column: number
  readonly policy: string | null
  readonly reason: string

  constructor(loc: Loc, reason: string, policy: string | null = null) {
    super(`${at(loc)}: ${policy === null ? "" : `policy ${JSON.stringify(policy)}: `}${reason}`)
    this.name = "CedarValidationError"
    this.file = loc.file
    this.line = loc.line
    this.column = loc.column
    this.policy = policy
    this.reason = reason
  }
}

const BOOL: CedarType = { kind: "bool", value: null }
const TRUE: CedarType = { kind: "bool", value: true }
const FALSE: CedarType = { kind: "bool", value: false }
const LONG: CedarType = { kind: "long" }
const STRING: CedarType = { kind: "string" }
const EMPTY_RECORD: RecordType = { kind: "record", attributes: new Map() }
const extension = (name: ExtensionType): CedarType => ({ kind: "extension", name })

const BUILTIN_TYPES: ReadonlyMap<string, CedarType> = new Map([
  ["Bool", BOOL],
  ["Long", LONG],
  ["String", STRING],
  ["decimal", extension("decimal")],
  ["ipaddr", extension("ipaddr")],
  ["datetime", extension("datetime")],
  ["duration", extension("duration")],
])

const IDENTIFIER = /^[_a-zA-Z][_a-zA-Z0-9]*$/

const at = (loc: Loc) => `${loc.file}:${loc.line}:${loc.column}`
const qualify = (namespace: string, name: string) => (namespace ? `${namespace}::${name}` : name)
const rootOf = (name: string) => name.split("::", 1)[0]!
const uidText = (type: string, id: string) => `${type}::${JSON.stringify(id)}`
const isActionTypeName = (name: string) => name === "Action" || name.endsWith("::Action")
const attrName = (name: string) => (IDENTIFIER.test(name) ? name : JSON.stringify(name))

export function show(type: CedarType): string {
  switch (type.kind) {
    case "bool":
      return "Bool"
    case "long":
      return "Long"
    case "string":
      return "String"
    case "set":
      return `Set<${show(type.element)}>`
    case "record": {
      const attributes = [...type.attributes].map(
        ([name, attribute]) => `${attrName(name)}${attribute.required ? "" : "?"}: ${show(attribute.type)}`,
      )
      return attributes.length ? `{ ${attributes.join(", ")} }` : "{}"
    }
    case "entity":
    case "extension":
      return type.name
  }
}

function lub(a: CedarType, b: CedarType): CedarType | null {
  if (a.kind === "bool" && b.kind === "bool") return a.value === b.value ? a : BOOL
  if (a.kind !== b.kind) return null
  switch (a.kind) {
    case "long":
    case "string":
      return a
    case "set": {
      const element = lub(a.element, (b as typeof a).element)
      return element && { kind: "set", element }
    }
    case "record": {
      const other = (b as typeof a).attributes
      if (a.attributes.size !== other.size) return null
      const attributes = new Map<string, AttributeType>()
      for (const [name, attribute] of a.attributes) {
        const match = other.get(name)
        if (!match || match.required !== attribute.required) return null
        const type = lub(attribute.type, match.type)
        if (!type) return null
        attributes.set(name, { type, required: attribute.required })
      }
      return { kind: "record", attributes }
    }
    case "entity":
    case "extension":
      return a.name === (b as typeof a).name ? a : null
    default:
      return null
  }
}

interface Declared<T> {
  readonly decl: T
  readonly namespace: string
  readonly loc: Loc
}

/** A name in one of `modules`, the namespaces modules own, is looked up there and among Cedar's own types, never outside it. */
export function resolveSchema(
  schemas: readonly Schema[],
  modules: ReadonlySet<string> = new Set(),
): {
  schema: ResolvedSchema
  errors: CedarValidationError[]
} {
  /** Whether a name written in `namespace` may mean what is declared under `name` as a whole. */
  const sees = (namespace: string, name: string) => {
    const root = rootOf(namespace)
    return !modules.has(root) || name.startsWith(`${root}::`)
  }
  const errors: CedarValidationError[] = []
  const fail = (loc: Loc, reason: string) => errors.push(new CedarValidationError(loc, reason))
  const entityDecls = new Map<string, Declared<EntityDecl>>()
  const externalEntities = new Map<string, Declared<EntityDecl>>()
  const actionDecls = new Map<string, Declared<ActionDecl> & { type: string; id: string }>()
  const externalActions = new Map<string, Declared<ActionDecl> & { type: string; id: string }>()
  const typeDecls = new Map<string, Declared<TypeDecl>>()

  const declare = <T extends { loc: Loc }>(map: Map<string, T>, key: string, what: string, entry: T) => {
    const first = map.get(key)
    if (first) fail(entry.loc, `${what} is declared twice (also ${at(first.loc)})`)
    else map.set(key, entry)
  }

  for (const schema of schemas) {
    const groups = [
      { namespace: "", declarations: schema.declarations },
      ...schema.namespaces.map((namespace) => ({ namespace: namespace.name, declarations: namespace.declarations })),
    ]
    for (const { namespace, declarations } of groups) {
      for (const decl of declarations) {
        if (decl.kind === "type") {
          const key = qualify(namespace, decl.name)
          declare(typeDecls, key, `common type ${JSON.stringify(key)}`, { decl, namespace, loc: decl.loc })
          continue
        }
        for (const name of decl.names) {
          const loc = decl.names.length > 1 ? name.loc : decl.loc
          if (decl.kind === "entity") {
            const key = qualify(namespace, name.name)
            const entry = { decl, namespace, loc }
            if (decl.external) externalEntities.set(key, externalEntities.get(key) ?? entry)
            else declare(entityDecls, key, `entity type ${JSON.stringify(key)}`, entry)
          } else {
            const type = qualify(namespace, "Action")
            const key = uidText(type, name.name)
            const entry = { decl, namespace, loc, type, id: name.name }
            if (decl.external) externalActions.set(key, externalActions.get(key) ?? entry)
            else declare(actionDecls, key, `action ${key}`, entry)
          }
        }
      }
    }
  }
  for (const [key, entry] of externalEntities) if (!entityDecls.has(key)) entityDecls.set(key, entry)
  for (const [key, entry] of externalActions) if (!actionDecls.has(key)) actionDecls.set(key, entry)

  const candidates = (namespace: string, name: string) => [
    ...(namespace ? [qualify(namespace, name)] : []),
    ...(sees(namespace, name) ? [name] : []),
  ]

  const findEntityType = (namespace: string, name: string) =>
    candidates(namespace, name).find((candidate) => entityDecls.has(candidate)) ?? null

  const commonTypes = new Map<string, CedarType | null>()
  const resolving = new Set<string>()

  const commonType = (key: string): CedarType | null => {
    if (commonTypes.has(key)) return commonTypes.get(key)!
    const entry = typeDecls.get(key)!
    if (resolving.has(key)) {
      fail(entry.loc, `common type ${JSON.stringify(key)} refers to itself`)
      commonTypes.set(key, null)
      return null
    }
    resolving.add(key)
    const type = toType(entry.decl.type, entry.namespace)
    resolving.delete(key)
    if (!commonTypes.has(key)) commonTypes.set(key, type)
    return commonTypes.get(key)!
  }

  const named = (name: string, namespace: string, loc: Loc): CedarType | null => {
    if (name.startsWith("__cedar::")) {
      const builtin = BUILTIN_TYPES.get(name.slice("__cedar::".length))
      if (builtin) return builtin
    } else {
      for (const candidate of candidates(namespace, name)) {
        if (typeDecls.has(candidate)) return commonType(candidate)
        if (entityDecls.has(candidate)) return { kind: "entity", name: candidate }
      }
      const builtin = BUILTIN_TYPES.get(name)
      if (builtin) return builtin
    }
    fail(loc, `unknown type ${JSON.stringify(name)}`)
    return null
  }

  const toType = (type: SchemaType, namespace: string): CedarType | null => {
    if (type.kind === "name") return named(type.name, namespace, type.loc)
    if (type.kind === "set") {
      const element = toType(type.element, namespace)
      return element && { kind: "set", element }
    }
    const attributes = new Map<string, AttributeType>()
    for (const attribute of type.attributes) {
      const resolved = toType(attribute.type, namespace)
      if (resolved) attributes.set(attribute.name, { type: resolved, required: attribute.required })
    }
    return { kind: "record", attributes }
  }

  for (const key of typeDecls.keys()) commonType(key)

  const parentsOf = new Map<string, string[]>()
  const entityTypes = new Map<string, ResolvedEntityType>()
  for (const [key, { decl, namespace }] of entityDecls) {
    const parents: string[] = []
    for (const parent of decl.parents) {
      const found = findEntityType(namespace, parent.name)
      if (found) parents.push(found)
      else
        fail(parent.loc, `unknown entity type ${JSON.stringify(parent.name)} in the parents of ${JSON.stringify(key)}`)
    }
    parentsOf.set(key, parents)
    const shape = decl.shape && toType(decl.shape, namespace)
    entityTypes.set(key, {
      name: key,
      attributes: shape?.kind === "record" ? shape.attributes : new Map(),
      ancestors: new Set(),
      tags: decl.tags && toType(decl.tags, namespace),
      enum: decl.enum,
    })
  }
  for (const [key, entity] of entityTypes) entityTypes.set(key, { ...entity, ancestors: closure(key, parentsOf) })

  const actionParents = new Map<string, string[]>()
  const actions = new Map<string, ResolvedAction>()
  for (const [key, { decl, namespace, type, id }] of actionDecls) {
    const parents: string[] = []
    for (const parent of decl.parents) {
      const parentType = parent.type === null || parent.type === "Action" ? qualify(namespace, "Action") : parent.type
      const uid = uidText(parentType, parent.id)
      if (actionDecls.has(uid) && sees(namespace, parentType)) parents.push(uid)
      else fail(parent.loc, `unknown action ${uid} in the parents of ${key}`)
    }
    actionParents.set(key, parents)
    let appliesTo: ResolvedAction["appliesTo"] = null
    if (decl.appliesTo) {
      const entityList = (list: readonly { name: string; loc: Loc }[] | null) =>
        (list ?? []).flatMap((item) => {
          const found = findEntityType(namespace, item.name)
          if (!found) fail(item.loc, `unknown entity type ${JSON.stringify(item.name)} in the appliesTo of ${key}`)
          return found ? [found] : []
        })
      let context = EMPTY_RECORD
      if (decl.appliesTo.context) {
        const resolved = toType(decl.appliesTo.context, namespace)
        if (resolved?.kind === "record") context = resolved
        else if (resolved)
          fail(decl.appliesTo.context.loc, `the context of ${key} must be a record type, found ${show(resolved)}`)
      }
      appliesTo = {
        principals: entityList(decl.appliesTo.principal),
        resources: entityList(decl.appliesTo.resource),
        context,
      }
    }
    actions.set(key, { uid: key, type, id, ancestors: new Set(), appliesTo })
  }

  const state = new Map<string, "visiting" | "done">()
  const visit = (key: string, path: string[]) => {
    if (state.get(key) === "done") return
    if (state.get(key) === "visiting") {
      const cycle = [...path.slice(path.indexOf(key)), key]
      fail(actionDecls.get(key)!.loc, `the action groups form a cycle: ${cycle.join(" in ")}`)
      return
    }
    state.set(key, "visiting")
    for (const parent of actionParents.get(key)!) visit(parent, [...path, key])
    state.set(key, "done")
  }
  for (const key of actions.keys()) visit(key, [])
  for (const [key, action] of actions) actions.set(key, { ...action, ancestors: closure(key, actionParents) })

  return { schema: { entityTypes, actions }, errors }
}

function closure(start: string, parentsOf: ReadonlyMap<string, readonly string[]>): Set<string> {
  const found = new Set<string>()
  const stack = [...(parentsOf.get(start) ?? [])]
  while (stack.length) {
    const next = stack.pop()!
    if (found.has(next)) continue
    found.add(next)
    stack.push(...(parentsOf.get(next) ?? []))
  }
  return found
}

interface Environment {
  readonly principal: string
  readonly resource: string
  readonly action: ResolvedAction
  readonly context: RecordType
}

interface Typed {
  readonly type: CedarType | null
  readonly effects: ReadonlySet<string>
}

const NO_EFFECTS: ReadonlySet<string> = new Set()
const typed = (type: CedarType | null, effects: ReadonlySet<string> = NO_EFFECTS): Typed => ({ type, effects })
const union = (a: ReadonlySet<string>, b: ReadonlySet<string>) => (b.size ? new Set([...a, ...b]) : a)
const intersect = (a: ReadonlySet<string>, b: ReadonlySet<string>) => new Set([...a].filter((item) => b.has(item)))
const boolType = (value: boolean | null) => (value === null ? BOOL : value ? TRUE : FALSE)

const key = (expr: Expr) =>
  JSON.stringify(expr, (name, value) =>
    name === "loc" ? undefined : typeof value === "bigint" ? `${value}n` : (value as unknown),
  )

function exprText(expr: Expr): string | null {
  if (expr.kind === "var") return expr.name
  if (expr.kind === "entity") return uidText(expr.type, expr.id)
  if (expr.kind !== "get") return null
  const target = exprText(expr.target)
  if (target === null) return null
  return IDENTIFIER.test(expr.attr) ? `${target}.${expr.attr}` : `${target}[${JSON.stringify(expr.attr)}]`
}

const EXTENSION_METHODS: ReadonlyMap<
  string,
  { readonly self: ExtensionType; readonly arg: ExtensionType | null; readonly result: CedarType }
> = new Map([
  ["lessThan", { self: "decimal", arg: "decimal", result: BOOL }],
  ["lessThanOrEqual", { self: "decimal", arg: "decimal", result: BOOL }],
  ["greaterThan", { self: "decimal", arg: "decimal", result: BOOL }],
  ["greaterThanOrEqual", { self: "decimal", arg: "decimal", result: BOOL }],
  ["isIpv4", { self: "ipaddr", arg: null, result: BOOL }],
  ["isIpv6", { self: "ipaddr", arg: null, result: BOOL }],
  ["isLoopback", { self: "ipaddr", arg: null, result: BOOL }],
  ["isMulticast", { self: "ipaddr", arg: null, result: BOOL }],
  ["isInRange", { self: "ipaddr", arg: "ipaddr", result: BOOL }],
  ["offset", { self: "datetime", arg: "duration", result: extension("datetime") }],
  ["durationSince", { self: "datetime", arg: "datetime", result: extension("duration") }],
  ["toDate", { self: "datetime", arg: null, result: extension("datetime") }],
  ["toTime", { self: "datetime", arg: null, result: extension("duration") }],
  ["toMilliseconds", { self: "duration", arg: null, result: LONG }],
  ["toSeconds", { self: "duration", arg: null, result: LONG }],
  ["toMinutes", { self: "duration", arg: null, result: LONG }],
  ["toHours", { self: "duration", arg: null, result: LONG }],
  ["toDays", { self: "duration", arg: null, result: LONG }],
])

const EXTENSION_CONSTRUCTORS: ReadonlyMap<string, { readonly type: ExtensionType; readonly what: string }> = new Map([
  ["decimal", { type: "decimal", what: "decimal" }],
  ["ip", { type: "ipaddr", what: "IP address or range" }],
  ["datetime", { type: "datetime", what: "datetime" }],
  ["duration", { type: "duration", what: "duration" }],
])

function constructs(name: string, text: string): boolean {
  try {
    callFunction(name, [text])
    return true
  } catch (error) {
    if (error instanceof CedarEvaluationError) return false
    throw error
  }
}

const annotationId = (policy: Policy) =>
  policy.annotations.find((annotation) => annotation.key === "id")?.value ?? `${policy.loc.file}:${policy.loc.line}`

export function validatePolicies(
  schema: ResolvedSchema,
  policies: readonly Policy[],
  id: (policy: Policy) => string = annotationId,
): CedarValidationError[] {
  const actionTypes = new Set([...schema.actions.values()].map((action) => action.type))
  return policies.flatMap((policy) => validatePolicy(schema, actionTypes, policy, id(policy)))
}

export function validate(
  schemas: readonly Schema[],
  policies: readonly Policy[],
  id?: (policy: Policy) => string,
): CedarValidationError[] {
  const { schema, errors } = resolveSchema(schemas)
  return errors.length ? errors : validatePolicies(schema, policies, id)
}

function validatePolicy(
  schema: ResolvedSchema,
  actionTypes: ReadonlySet<string>,
  policy: Policy,
  policyId: string,
): CedarValidationError[] {
  const found = new Map<string, CedarValidationError>()
  const report = (loc: Loc, reason: string) => {
    const error = new CedarValidationError(loc, reason, policyId)
    if (!found.has(error.message)) found.set(error.message, error)
  }
  const descends = (type: string, ancestor: string) =>
    type === ancestor ||
    (schema.entityTypes.get(type)?.ancestors.has(ancestor) ?? false) ||
    (actionTypes.has(type) &&
      [...schema.actions.values()].some(
        (action) =>
          action.type === type && [...action.ancestors].some((uid) => schema.actions.get(uid)?.type === ancestor),
      ))

  const entityLiteral = (uid: EntityUid): CedarType | null => {
    const text = uidText(uid.type, uid.id)
    if (schema.actions.has(text)) return { kind: "entity", name: uid.type }
    const entity = schema.entityTypes.get(uid.type)
    if (!entity) {
      report(
        uid.loc,
        isActionTypeName(uid.type) || actionTypes.has(uid.type)
          ? `unknown action ${text}`
          : `unknown entity type ${JSON.stringify(uid.type)}`,
      )
      return null
    }
    if (entity.enum && !entity.enum.includes(uid.id)) {
      report(
        uid.loc,
        `${text} is not a ${uid.type}; its choices are ${entity.enum.map((id) => JSON.stringify(id)).join(", ")}`,
      )
      return null
    }
    return { kind: "entity", name: uid.type }
  }

  const knownType = (type: string, loc: Loc) => {
    if (schema.entityTypes.has(type) || actionTypes.has(type)) return true
    report(loc, `unknown entity type ${JSON.stringify(type)}`)
    return false
  }

  const headTarget = (scope: HeadScope) => (scope.kind === "is" ? scope.in : scope.kind === "any" ? null : scope.entity)

  const checkHead = (scope: HeadScope) => {
    let ok = true
    if (scope.kind === "is") ok = knownType(scope.type, scope.loc)
    const target = headTarget(scope)
    if (target?.kind === "entity" && !entityLiteral(target)) ok = false
    return ok
  }

  const matchesHead = (scope: HeadScope, type: string) => {
    if (scope.kind === "any") return true
    if (scope.kind === "is" && scope.type !== type) return false
    const target = headTarget(scope)
    if (target === null || target.kind === "slot") return true
    return scope.kind === "eq" ? target.type === type : descends(type, target.type)
  }

  const checkActions = (scope: ActionScope) => {
    let ok = true
    for (const uid of scope.kind === "any" ? [] : scope.kind === "eq" ? [scope.entity] : scope.entities)
      if (!schema.actions.has(uidText(uid.type, uid.id))) {
        report(uid.loc, `unknown action ${uidText(uid.type, uid.id)}`)
        ok = false
      }
    return ok
  }

  const actionTest = (scope: ActionScope): Expr => {
    const { loc } = scope
    if (scope.kind === "any") return { kind: "bool", value: true, loc }
    const left: Expr = { kind: "var", name: "action", loc }
    if (scope.kind === "eq") return { kind: "binary", op: "==", left, right: scope.entity, loc }
    return { kind: "binary", op: "in", left, right: { kind: "set", elements: scope.entities, loc }, loc }
  }

  const headOk = checkHead(policy.principal)
  const resourceOk = checkHead(policy.resource)
  const actionsOk = checkActions(policy.action)
  for (const condition of policy.conditions)
    for (const part of subexpressions(condition.body)) {
      if (part.kind === "entity") entityLiteral(part)
      else if (part.kind === "is") knownType(part.type, part.loc)
    }
  if (!headOk || !resourceOk || !actionsOk) return [...found.values()]

  const scope = actionTest(policy.action)
  for (const action of schema.actions.values()) {
    if (!action.appliesTo) continue
    const { principals, resources, context } = action.appliesTo
    for (const principal of principals) {
      if (!matchesHead(policy.principal, principal)) continue
      for (const resource of resources) {
        const environment = { principal, resource, action, context }
        const check = createChecker(schema, actionTypes, environment, report, entityLiteral, knownType, descends)
        const matched = check(scope, NO_EFFECTS).type
        if (matched?.kind !== "bool" || !matched.value || !matchesHead(policy.resource, resource)) continue
        let caps = NO_EFFECTS
        for (const { kind, body } of policy.conditions) {
          const { type, effects } = check(body, caps)
          if (type && type.kind !== "bool") report(body.loc, `the "${kind}" clause must be Bool, found ${show(type)}`)
          else if (type?.value === (kind === "unless")) break
          if (kind === "when") caps = union(caps, effects)
        }
      }
    }
  }
  return [...found.values()]
}

function* subexpressions(expr: Expr): Generator<Expr> {
  yield expr
  switch (expr.kind) {
    case "if":
      yield* subexpressions(expr.test)
      yield* subexpressions(expr.then)
      yield* subexpressions(expr.else)
      return
    case "and":
    case "or":
    case "binary":
      yield* subexpressions(expr.left)
      yield* subexpressions(expr.right)
      return
    case "not":
    case "neg":
      yield* subexpressions(expr.operand)
      return
    case "has":
    case "get":
    case "like":
      yield* subexpressions(expr.target)
      return
    case "is":
      yield* subexpressions(expr.target)
      if (expr.in) yield* subexpressions(expr.in)
      return
    case "method":
      yield* subexpressions(expr.target)
      for (const arg of expr.args) yield* subexpressions(arg)
      return
    case "call":
      for (const arg of expr.args) yield* subexpressions(arg)
      return
    case "set":
      for (const element of expr.elements) yield* subexpressions(element)
      return
    case "record":
      for (const entry of expr.entries) yield* subexpressions(entry.value)
  }
}

function createChecker(
  schema: ResolvedSchema,
  actionTypes: ReadonlySet<string>,
  environment: Environment,
  report: (loc: Loc, reason: string) => void,
  entityLiteral: (uid: EntityUid) => CedarType | null,
  knownType: (type: string, loc: Loc) => boolean,
  descends: (type: string, ancestor: string) => boolean,
) {
  const boolOf = (part: Typed, loc: Loc, reason: (found: string) => string): boolean | null => {
    if (part.type === null) return null
    if (part.type.kind !== "bool") {
      report(loc, reason(show(part.type)))
      return null
    }
    return part.type.value
  }

  const want = (part: Typed, kind: CedarType["kind"], loc: Loc, reason: (found: string) => string) => {
    if (part.type === null) return false
    if (part.type.kind === kind) return true
    report(loc, reason(show(part.type)))
    return false
  }

  const wantExtension = (part: Typed, name: ExtensionType, loc: Loc, reason: (found: string) => string) => {
    if (part.type === null) return false
    if (part.type.kind === "extension" && part.type.name === name) return true
    report(loc, reason(show(part.type)))
    return false
  }

  const attributesOf = (type: CedarType): ReadonlyMap<string, AttributeType> | null => {
    if (type.kind === "record") return type.attributes
    if (type.kind === "entity") return schema.entityTypes.get(type.name)?.attributes ?? new Map()
    return null
  }

  const literal = (expr: Expr): string | null => {
    switch (expr.kind) {
      case "bool":
      case "long":
      case "string":
        return `${expr.kind} ${expr.value}`
      case "entity":
        return uidText(expr.type, expr.id)
      case "var":
        return expr.name === "action" ? environment.action.uid : null
      default:
        return null
    }
  }

  const membership = (left: Expr, type: string, right: Expr, ancestor: string): CedarType => {
    const action = schema.actions.get(literal(left) ?? "")
    const targets = (right.kind === "set" ? right.elements : [right]).map(literal)
    if (action && !targets.includes(null))
      return boolType(targets.some((target) => target === action.uid || action.ancestors.has(target!)))
    return descends(type, ancestor) ? BOOL : FALSE
  }

  const inTarget = (right: Typed, loc: Loc, operator: string): string | null => {
    if (right.type === null) return null
    if (right.type.kind === "entity") return right.type.name
    if (right.type.kind === "set" && right.type.element.kind === "entity") return right.type.element.name
    report(loc, `"${operator}" takes an entity or a set of entities on the right, found ${show(right.type)}`)
    return null
  }

  const check = (expr: Expr, caps: ReadonlySet<string>): Typed => {
    switch (expr.kind) {
      case "bool":
        return typed(boolType(expr.value))
      case "long":
        return typed(LONG)
      case "string":
        return typed(STRING)
      case "entity":
        return typed(entityLiteral(expr))
      case "var":
        if (expr.name === "context") return typed(environment.context)
        return typed({
          kind: "entity",
          name:
            expr.name === "action"
              ? environment.action.type
              : expr.name === "principal"
                ? environment.principal
                : environment.resource,
        })
      case "and": {
        const left = check(expr.left, caps)
        const l = boolOf(left, expr.left.loc, (found) => `"&&" takes Bool operands, found ${found}`)
        if (l === false) return typed(FALSE)
        const right = check(expr.right, union(caps, left.effects))
        const r = boolOf(right, expr.right.loc, (found) => `"&&" takes Bool operands, found ${found}`)
        if (r === false) return typed(FALSE)
        return typed(l === true && r === true ? TRUE : BOOL, union(left.effects, right.effects))
      }
      case "or": {
        const left = check(expr.left, caps)
        const l = boolOf(left, expr.left.loc, (found) => `"||" takes Bool operands, found ${found}`)
        if (l === true) return typed(TRUE, left.effects)
        const right = check(expr.right, caps)
        const r = boolOf(right, expr.right.loc, (found) => `"||" takes Bool operands, found ${found}`)
        if (l === false) return typed(boolType(r), right.effects)
        if (r === true) return typed(TRUE, right.effects)
        if (r === false) return typed(BOOL, left.effects)
        return typed(BOOL, intersect(left.effects, right.effects))
      }
      case "if": {
        const test = check(expr.test, caps)
        const c = boolOf(test, expr.test.loc, (found) => `the condition of "if" must be Bool, found ${found}`)
        if (c === false) return check(expr.else, caps)
        const then = check(expr.then, union(caps, test.effects))
        if (c === true) return typed(then.type, union(test.effects, then.effects))
        const otherwise = check(expr.else, caps)
        if (!then.type || !otherwise.type) return typed(null)
        const type = lub(then.type, otherwise.type)
        if (!type) {
          report(expr.loc, `the branches of "if" have different types: ${show(then.type)} and ${show(otherwise.type)}`)
          return typed(null)
        }
        return typed(type, intersect(union(test.effects, then.effects), otherwise.effects))
      }
      case "not": {
        const value = boolOf(check(expr.operand, caps), expr.operand.loc, (found) => `"!" takes a Bool, found ${found}`)
        return typed(value === null ? BOOL : boolType(!value))
      }
      case "neg":
        want(check(expr.operand, caps), "long", expr.operand.loc, (found) => `"-" takes a Long, found ${found}`)
        return typed(LONG)
      case "binary":
        return binary(expr, caps)
      case "has": {
        const target = check(expr.target, caps)
        if (!target.type) return typed(BOOL)
        const attributes = attributesOf(target.type)
        if (!attributes) {
          report(expr.target.loc, `"has" applies to an entity or a record, found ${show(target.type)}`)
          return typed(BOOL)
        }
        const attribute = attributes.get(expr.attr)
        if (!attribute) return typed(FALSE)
        const effect = `${key(expr.target)}.${JSON.stringify(expr.attr)}`
        // A required attribute of an entity is no proof: the entity itself may be missing from the store.
        const known = caps.has(effect) || (attribute.required && target.type.kind === "record")
        return typed(known ? TRUE : BOOL, new Set([effect]))
      }
      case "get": {
        const target = check(expr.target, caps)
        if (!target.type) return typed(null)
        const attributes = attributesOf(target.type)
        if (!attributes) {
          report(expr.loc, `".${expr.attr}" reads an attribute of an entity or a record, found ${show(target.type)}`)
          return typed(null)
        }
        const text = exprText(expr.target)
        const subject = target.type.kind === "entity" ? target.type.name : (text ?? "the record")
        const attribute = attributes.get(expr.attr)
        if (!attribute) {
          const names = [...attributes.keys()].map(attrName)
          report(
            expr.loc,
            `${subject} has no attribute ${JSON.stringify(expr.attr)} (${names.length ? `it has: ${names.join(", ")}` : "it has none"})`,
          )
          return typed(null)
        }
        if (!attribute.required && !caps.has(`${key(expr.target)}.${JSON.stringify(expr.attr)}`))
          report(
            expr.loc,
            `${subject}'s attribute ${JSON.stringify(expr.attr)} is optional; test ${text ?? "it"} has ${attrName(expr.attr)} first`,
          )
        return typed(attribute.type)
      }
      case "like":
        want(
          check(expr.target, caps),
          "string",
          expr.target.loc,
          (found) => `"like" applies to a String, found ${found}`,
        )
        return typed(BOOL)
      case "is": {
        const target = check(expr.target, caps)
        const known = knownType(expr.type, expr.loc)
        if (!want(target, "entity", expr.target.loc, (found) => `"is" applies to an entity, found ${found}`) || !known)
          return typed(BOOL)
        const matches = (target.type as { name: string }).name === expr.type
        if (!expr.in) return typed(matches ? TRUE : FALSE)
        if (!matches) return typed(FALSE)
        const ancestor = inTarget(check(expr.in, caps), expr.in.loc, "in")
        return typed(ancestor === null ? BOOL : membership(expr.target, expr.type, expr.in, ancestor))
      }
      case "method":
        return method(expr, caps)
      case "call": {
        const constructor = EXTENSION_CONSTRUCTORS.get(expr.name)!
        if (expr.args.length !== 1) {
          for (const arg of expr.args) check(arg, caps)
          report(expr.loc, wrongArity(expr.name, 1, expr.args.length))
          return typed(extension(constructor.type))
        }
        const arg = expr.args[0]!
        if (arg.kind !== "string") {
          check(arg, caps)
          report(arg.loc, `${expr.name} takes a string literal in strict validation`)
        } else if (!constructs(expr.name, arg.value))
          report(arg.loc, `${JSON.stringify(arg.value)} is not a valid ${constructor.what}`)
        return typed(extension(constructor.type))
      }
      case "set": {
        if (!expr.elements.length) {
          report(expr.loc, "the empty set [] has no element type, which strict validation refuses")
          return typed(null)
        }
        let element: CedarType | null = null
        let failed = false
        for (const item of expr.elements) {
          const { type } = check(item, caps)
          if (!type) {
            failed = true
            continue
          }
          if (failed) continue
          const joined: CedarType | null = element ? lub(element, type) : type
          if (!joined) {
            report(expr.loc, `the set mixes element types: ${show(element!)} and ${show(type)}`)
            failed = true
          } else element = joined
        }
        return typed(failed || !element ? null : { kind: "set", element })
      }
      case "record": {
        const attributes = new Map<string, AttributeType>()
        let failed = false
        for (const entry of expr.entries) {
          const { type } = check(entry.value, caps)
          if (type) attributes.set(entry.key, { type, required: true })
          else failed = true
        }
        return typed(failed ? null : { kind: "record", attributes })
      }
    }
  }

  const binary = (expr: Extract<Expr, { kind: "binary" }>, caps: ReadonlySet<string>): Typed => {
    const left = check(expr.left, caps)
    const right = check(expr.right, caps)
    const op = expr.op
    switch (op) {
      case "+":
      case "-":
      case "*":
        want(left, "long", expr.left.loc, (found) => `"${op}" takes Long operands, found ${found}`)
        want(right, "long", expr.right.loc, (found) => `"${op}" takes Long operands, found ${found}`)
        return typed(LONG)
      case "<":
      case "<=":
      case ">":
      case ">=": {
        if (!left.type || !right.type) return typed(BOOL)
        const comparable = (type: CedarType) =>
          type.kind === "long" || (type.kind === "extension" && (type.name === "datetime" || type.name === "duration"))
        if (!comparable(left.type) || !comparable(right.type) || !lub(left.type, right.type))
          report(
            expr.loc,
            `"${op}" takes two Long, two datetime or two duration operands, found ${show(left.type)} and ${show(right.type)}`,
          )
        return typed(BOOL)
      }
      case "==":
      case "!=": {
        if (!left.type || !right.type) return typed(BOOL)
        const leftLiteral = literal(expr.left)
        const rightLiteral = literal(expr.right)
        let equal: boolean | null = null
        if (leftLiteral !== null && rightLiteral !== null) equal = leftLiteral === rightLiteral
        else if (left.type.kind === "entity" && right.type.kind === "entity" && left.type.name !== right.type.name)
          equal = false
        else if (!lub(left.type, right.type)) {
          report(expr.loc, `"${op}" cannot compare ${show(left.type)} with ${show(right.type)}`)
          return typed(BOOL)
        }
        return typed(boolType(equal === null ? null : op === "==" ? equal : !equal))
      }
      case "in": {
        if (!left.type || !right.type) return typed(BOOL)
        if (left.type.kind !== "entity") {
          report(expr.left.loc, `"in" takes an entity on the left, found ${show(left.type)}`)
          return typed(BOOL)
        }
        const ancestor = inTarget(right, expr.right.loc, "in")
        if (ancestor === null) return typed(BOOL)
        return typed(membership(expr.left, left.type.name, expr.right, ancestor))
      }
    }
  }

  const method = (expr: Extract<Expr, { kind: "method" }>, caps: ReadonlySet<string>): Typed => {
    const target = check(expr.target, caps)
    const args = expr.args.map((arg) => check(arg, caps))
    const name = expr.name
    const signature = EXTENSION_METHODS.get(name)
    if (signature) {
      const arityError = methodArityError(name, args.length)
      if (arityError) {
        report(expr.loc, arityError)
        return typed(signature.result)
      }
      const self = wantExtension(
        target,
        signature.self,
        expr.target.loc,
        (found) => `${name} is a method of ${signature.self}, found ${found}`,
      )
      args.forEach((arg, i) =>
        wantExtension(
          arg,
          signature.arg!,
          expr.args[i]!.loc,
          (found) => `${name} takes ${signature.arg} arguments, found ${found}`,
        ),
      )
      return typed(self || signature.result.kind === "bool" ? signature.result : null)
    }
    switch (name) {
      case "contains":
      case "containsAll":
      case "containsAny":
      case "isEmpty": {
        if (!want(target, "set", expr.target.loc, (found) => `${name} applies to a Set, found ${found}`))
          return typed(BOOL)
        const element = (target.type as { element: CedarType }).element
        const arg = args[0]
        if (!arg?.type) return typed(BOOL)
        if (name === "contains") {
          if (!lub(element, arg.type))
            report(expr.args[0]!.loc, `contains looks for a ${show(element)} in this set, found ${show(arg.type)}`)
        } else if (arg.type.kind !== "set" || !lub(element, arg.type.element))
          report(expr.args[0]!.loc, `${name} takes a Set<${show(element)}>, found ${show(arg.type)}`)
        return typed(BOOL)
      }
      case "hasTag":
      case "getTag": {
        want(args[0]!, "string", expr.args[0]!.loc, (found) => `${name} takes a String, found ${found}`)
        if (!want(target, "entity", expr.target.loc, (found) => `${name} applies to an entity, found ${found}`))
          return typed(name === "hasTag" ? BOOL : null)
        const entity = (target.type as { name: string }).name
        const tags = schema.entityTypes.get(entity)?.tags ?? null
        const effect = `${key(expr.target)}#tag#${key(expr.args[0]!)}`
        if (name === "hasTag") {
          if (!tags) return typed(FALSE)
          return typed(caps.has(effect) ? TRUE : BOOL, new Set([effect]))
        }
        if (!tags) {
          report(expr.loc, `${entity} has no tags`)
          return typed(null)
        }
        if (!caps.has(effect))
          report(
            expr.loc,
            `getTag reads a tag that may be missing; test ${exprText(expr.target) ?? "it"}.hasTag(…) with the same key first`,
          )
        return typed(tags)
      }
    }
    return typed(null)
  }

  return check
}
