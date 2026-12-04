import { fileURLToPath } from "node:url"
import { createEntityStore, evaluate, type Entity, type PolicyEntry } from "../authz/evaluate.ts"
import { show, type CedarType } from "../authz/validate.ts"
import { formatUid, type CedarRecord, type Value } from "../authz/values.ts"
import type { AuthzState, CompiledAction, CompiledPolicy } from "../build/authz.ts"
import { suggest } from "../shared/suggest.ts"
import type { ActionName, ContextOf, EntityRef, PrincipalOf, ResourceOf } from "../shared/authz.ts"
import { isPlain, isRef, Mismatch, shown, toRecord, toValue } from "../server/authz/entities.ts"
import type { TemplateLink } from "../server/authz/define.ts"
import { linkTemplates } from "../server/authz/links.ts"
import { startProcess } from "./processes.ts"

type RecordType = Extract<CedarType, { kind: "record" }>
type Types = Parameters<typeof toValue>[2]

/** The compiled set the checks read: what `#hamur/authz/policies` holds, with the type of each action's context. */
interface CompiledSet {
  policies: CompiledPolicy[]
  actions: Record<string, CompiledAction>
  index: Record<string, number[]>
  entityTypes: Types
  contexts: Record<string, RecordType>
}

/** An entity in Cedar's JSON entity form, its attributes typed by `HamurAuthz`. */
export type AuthorizerEntity = HamurAuthz extends { entities: infer E }
  ? {
      [T in keyof E & string]: {
        uid: EntityRef<T>
        attrs: E[T] extends { attrs: infer A } ? A : never
        parents?: EntityRef[]
        tags?: E[T] extends { tags: infer G } ? ([G] extends [never] ? never : Record<string, G>) : never
      }
    }[keyof E & string]
  : { uid: EntityRef; attrs: Record<string, unknown>; parents?: EntityRef[]; tags?: Record<string, unknown> }

export interface AuthorizerRequest<A extends ActionName = ActionName> {
  principal: EntityRef<PrincipalOf<A>>
  action: A
  resource: EntityRef<ResourceOf<A>>
  context?: ContextOf<A>
  entities: AuthorizerEntity[]
  /** As `links` of `defineEntities` returns them for this request. */
  links?: TemplateLink[]
}

export interface AuthorizerResult {
  decision: "allow" | "deny"
  determining: string[]
  errors: Array<{ policy: string; message: string }>
}

export interface Authorizer {
  check<A extends ActionName>(request: AuthorizerRequest<A>): AuthorizerResult
}

export interface AuthorizerOptions {
  rootDir?: string
}

const CHILD = fileURLToPath(new URL("./child.ts", import.meta.url))
const MARK = "HAMUR_AUTHZ "
const POLICY_CODES = /^HAMUR_E12(?:5[5-9]|6[0-3])$/
const EMPTY: CedarRecord = new Map()
const fail = (message: string) => new Error(`hamur/test: ${message}`)

/** The set a test process checks against; the child of a runner without Bun hands it over as `literal` text. */
export async function authzSet(state: AuthzState): Promise<CompiledSet> {
  const { actionName } = await import("../build/authz.ts")
  const contexts: Record<string, RecordType> = {}
  for (const action of state.schema.actions.values())
    if (action.appliesTo) contexts[actionName(action)] = action.appliesTo.context
  return {
    policies: state.policies,
    actions: state.actions,
    index: state.index,
    entityTypes: state.schema.entityTypes,
    contexts,
  }
}

export async function authzSetText(state: AuthzState): Promise<string> {
  const { literal } = await import("../build/authz.ts")
  return literal(await authzSet(state))
}

async function loadSet(rootDir: string): Promise<CompiledSet | undefined> {
  if (!process.env.VITEST) {
    const { loadAuthz } = await import("../build/context.ts")
    try {
      const state = await loadAuthz(rootDir)
      return state && (await authzSet(state))
    } catch (error) {
      throw prefixed(error)
    }
  }
  const input = JSON.stringify({ rootDir, testDotenv: false })
  const child = startProcess(typeof Bun !== "undefined" ? process.execPath : "bun", [CHILD, "authz"], {
    cwd: rootDir,
    env: { ...process.env },
    input,
  })
  await child.exited
  const line = child
    .output()
    .split("\n")
    .find((text) => text.startsWith(MARK))
  if (line === undefined) throw fail(`the policies could not be read:\n${child.output()}`)
  const result = JSON.parse(line.slice(MARK.length)) as { set?: string | null; error?: string; policyError?: boolean }
  if (result.error !== undefined) throw result.policyError ? fail(result.error) : new Error(result.error)
  return result.set ? (new Function(`return ${result.set}`)() as CompiledSet) : undefined
}

/** A policy error of the build gets the `hamur/test: ` prefix; any other error of the app or the build passes through. */
export function prefixed(error: unknown): unknown {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === "string" && POLICY_CODES.test(code) ? fail((error as Error).message) : error
}

function entityOf(data: AuthorizerEntity, types: Types): Entity {
  const {
    uid,
    attrs = {},
    parents = [],
    tags: tagged = {},
  } = data as {
    uid: EntityRef
    attrs?: Record<string, unknown>
    parents?: EntityRef[]
    tags?: Record<string, unknown>
  }
  if (!isRef(uid)) throw fail(`an entity has uid = ${shown(uid)}; a uid is { type, id }, both strings`)
  const declared = types.get(uid.type)
  const named = `entity ${formatUid(uid)}`
  if (!declared) throw fail(`${named} has a type the schema does not declare`)
  if (!isPlain(attrs)) throw fail(`${named} has attrs = ${shown(attrs)}, which is not a plain object`)
  const convert = (what: string) => (name: string, value: unknown, expected: CedarType) => {
    try {
      return toValue(value, expected, types)
    } catch (error) {
      if (!(error instanceof Mismatch)) throw error
      const reason = error.notInteger ? "a Long is an integer" : `the schema declares ${show(expected)}`
      throw fail(`${named} has ${what} ${JSON.stringify(name)} = ${shown(value)}; ${reason}`)
    }
  }
  for (const [name, value] of Object.entries(attrs))
    if (value !== undefined && !declared.attributes.has(name))
      throw fail(`${named} has attribute ${JSON.stringify(name)}; the schema declares no such attribute`)
  const tags = new Map<string, Value>()
  for (const [name, value] of Object.entries(tagged)) {
    if (!declared.tags) throw fail(`${named} has tag ${JSON.stringify(name)}; the schema declares no tags`)
    tags.set(name, convert("tag")(name, value, declared.tags))
  }
  for (const parent of parents)
    if (!isRef(parent) || !declared.ancestors.has(parent.type))
      throw fail(
        `${named} has parent ${isRef(parent) ? formatUid(parent) : shown(parent)}; ${uid.type} is in [${[...declared.ancestors].join(", ")}]`,
      )
  return {
    uid: { type: uid.type, id: uid.id },
    attrs: toRecord(attrs, declared.attributes, types, convert("attribute")),
    parents: parents.map(({ type, id }) => ({ type, id })),
    tags,
  }
}

function contextOf(
  context: Record<string, unknown> | undefined,
  type: RecordType | undefined,
  name: string,
  types: Types,
): CedarRecord {
  if (context === undefined) return EMPTY
  if (!isPlain(context) || !type)
    throw fail(`check.context of ${JSON.stringify(name)} must be an object the schema declares`)
  try {
    return toValue(context, type, types) as CedarRecord
  } catch (error) {
    if (!(error instanceof Mismatch)) throw error
    throw fail(`check.context = ${shown(context)} does not match the context of ${JSON.stringify(name)}: ${show(type)}`)
  }
}

function makeAuthorizer(set: CompiledSet | undefined): Authorizer {
  return {
    check(request) {
      if (!set) throw fail("the app has no server/policies/; there is nothing to check")
      const { principal, resource, action: name } = request
      const action = Object.hasOwn(set.actions, name) ? set.actions[name] : undefined
      if (!action) {
        const hint = suggest(String(name), Object.keys(set.actions))
        throw fail(
          `check.action ${JSON.stringify(name)} is not an action of the authorization schema${hint ? ` (did you mean ${JSON.stringify(hint)}?)` : ""}`,
        )
      }
      const entries = set.index[`${name}|${principal.type}|${resource.type}`]
      if (!entries)
        throw fail(
          `action ${JSON.stringify(name)} does not apply to a principal of type ${JSON.stringify(principal.type)} and a resource of type ${JSON.stringify(resource.type)}`,
        )
      const given = request.entities.map((data) => entityOf(data, set.entityTypes))
      const actions: Entity[] = Object.values(set.actions).map(({ type, id, groups }) => ({
        uid: { type, id },
        attrs: EMPTY,
        parents: groups,
      }))
      let store
      try {
        store = createEntityStore([...actions, ...given])
      } catch (error) {
        throw fail((error as Error).message)
      }
      let linked
      try {
        linked = linkTemplates(set, request.links === undefined ? [] : request.links, "check.links is")
      } catch (error) {
        throw fail((error as Error).message)
      }
      const policies: PolicyEntry[] = [...entries.map((at) => set.policies[at]!), ...linked]
      const result = evaluate(
        {
          principal,
          action: { type: action.type, id: action.id },
          resource,
          context: contextOf(request.context, set.contexts[name], name, set.entityTypes),
        },
        policies,
        store,
      )
      return {
        decision: result.decision,
        determining: result.determining,
        errors: result.errors.map(({ policy, message }) => ({ policy, message })),
      }
    },
  }
}

/** The policies of the app and its layers, read, validated and compiled by the build's own code, checked without a server. */
export async function createAuthorizer(options: AuthorizerOptions = {}): Promise<Authorizer> {
  return makeAuthorizer(await loadSet(options.rootDir ?? process.cwd()))
}
