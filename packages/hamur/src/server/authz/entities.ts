import {
  evaluate,
  type AuthzRequest,
  type AuthzResult,
  type Entity,
  type EntityStore,
  type PolicyEntry,
} from "../../authz/evaluate.ts"
import { parseDatetime, parseDecimal, parseDuration, parseIp } from "../../authz/extensions.ts"
import {
  show,
  type AttributeType,
  type CedarType,
  type ExtensionType,
  type ResolvedEntityType,
} from "../../authz/validate.ts"
import {
  CedarEvaluationError,
  CedarSet,
  Datetime,
  fitsLong,
  formatUid,
  uidKey,
  type CedarRecord,
  type EntityRef,
  type Value,
} from "../../authz/values.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2301, HAMUR_E2302, HAMUR_E2305 } from "../../shared/diagnostics/texts/server.ts"
import { requestStore, withinAuthz } from "../context.ts"
import type { HamurEvent } from "../event.ts"
import { memoized } from "../memo.ts"
import { authzModules, entityDefinitions, type AuthzSet, type EntitiesDefinition } from "./define.ts"

const MAX_ENTITIES = 10_000
const MAX_DEPTH = 32

const PARTS = {
  principal: "principal of defineEntities",
  source: "an entity source",
  links: "links of defineEntities",
}

const ENTITY_KEYS = ["id", "attrs", "parents", "tags"]

/** A `tableEntities` source reads its columns as the entity type declares them. */
type Source = (ids: readonly string[], ctx: { event: HamurEvent }, type: ResolvedEntityType) => unknown

const EMPTY: CedarRecord = new Map()

const EXTENSIONS: Record<ExtensionType, { fn: string; parse: (text: string) => Value }> = {
  decimal: { fn: "decimal", parse: parseDecimal },
  ipaddr: { fn: "ip", parse: parseIp },
  datetime: { fn: "datetime", parse: parseDatetime },
  duration: { fn: "duration", parse: parseDuration },
}

export class Mismatch extends Error {
  readonly notInteger: boolean
  constructor(notInteger = false) {
    super()
    this.notInteger = notInteger
  }
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

export const isPlain = (value: unknown): value is Record<string, unknown> =>
  isObject(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value))

export function shown(value: unknown): string {
  if (typeof value === "number" || typeof value === "bigint") return String(value)
  const tag = Object.prototype.toString.call(value)
  if (isObject(value) && !(value instanceof Date) && !isPlain(value)) return tag
  try {
    return (
      JSON.stringify(value, (_, item: unknown) => (typeof item === "bigint" ? String(item) : item)) ?? String(value)
    )
  } catch {
    return tag
  }
}

export const isRef = (value: unknown): value is EntityRef =>
  isObject(value) && typeof value.type === "string" && typeof value.id === "string"

function toExtension(value: unknown, name: ExtensionType): Value {
  if (name === "datetime" && value instanceof Date && !Number.isNaN(value.getTime()))
    return new Datetime(BigInt(value.getTime()))
  const { fn, parse } = EXTENSIONS[name]
  const escape = isObject(value) ? value.__extn : undefined
  if (!isObject(escape) || escape.fn !== fn || typeof escape.arg !== "string") throw new Mismatch()
  try {
    return parse(escape.arg)
  } catch (error) {
    if (error instanceof CedarEvaluationError) throw new Mismatch()
    throw error
  }
}

export function toValue(value: unknown, type: CedarType, types: AuthzSet["entityTypes"]): Value {
  switch (type.kind) {
    case "bool":
      if (typeof value === "boolean") return value
      break
    case "string":
      if (typeof value === "string") return value
      break
    case "long":
      if (typeof value === "number") {
        if (!Number.isSafeInteger(value)) throw new Mismatch(true)
        return BigInt(value)
      }
      if (typeof value === "bigint" && fitsLong(value)) return value
      break
    case "set":
      if (Array.isArray(value)) return new CedarSet(Array.from(value, (item) => toValue(item, type.element, types)))
      break
    case "record":
      if (isPlain(value)) {
        for (const name of Object.keys(value))
          if (!type.attributes.has(name) && value[name] !== undefined) throw new Mismatch()
        return toRecord(value, type.attributes, types)
      }
      break
    case "entity":
      if (isRef(value) && value.type === type.name) {
        const choices = types.get(type.name)?.enum
        if (!choices || choices.includes(value.id)) return { type: value.type, id: value.id }
      }
      break
    case "extension":
      return toExtension(value, type.name)
  }
  throw new Mismatch()
}

export function toRecord(
  values: Record<string, unknown>,
  attributes: ReadonlyMap<string, AttributeType>,
  types: AuthzSet["entityTypes"],
  convert: (name: string, value: unknown, type: CedarType) => Value = (_, value, type) => toValue(value, type, types),
): CedarRecord {
  const record = new Map<string, Value>()
  for (const [name, { type, required }] of attributes) {
    const value = Object.hasOwn(values, name) ? values[name] : undefined
    if (value !== undefined || required) record.set(name, convert(name, value, type))
  }
  return record
}

/** The ids one check added to the calls of the sources; an id another check had asked for is that check's. */
export interface Tally {
  entities: number
}

/** The entities of one request: each read once, the ids requested in one microtask turn in one call per type. */
export class RequestEntities {
  readonly set: AuthzSet
  readonly #event: HamurEvent
  /** Each type's source, as the `sources` of its owner's `entities.ts` holds it. */
  readonly #sources = new Map<string, { read: Source; holder: unknown }>()
  readonly #types: AuthzSet["entityTypes"]
  readonly #actions = new Map<string, Entity>()
  readonly #known = new Map<string, Entity | undefined>()
  readonly #loading = new Map<string, Promise<void>>()
  readonly #batches = new Map<string, { ids: Set<string>; done: Promise<void> }>()
  /** The entities whose whole parent chain is known. */
  readonly #walked = new Set<string>()
  #requested = 0

  constructor(event: HamurEvent, definitions: readonly EntitiesDefinition[], set: AuthzSet) {
    this.set = set
    this.#event = event
    for (const { sources } of definitions)
      for (const [type, read] of Object.entries(sources as unknown as Record<string, Source | undefined>))
        if (read && !this.#sources.has(type)) this.#sources.set(type, { read, holder: sources })
    this.#types = set.entityTypes
    for (const { type, id, groups } of Object.values(set.actions))
      this.#actions.set(uidKey({ type, id }), { uid: { type, id }, attrs: EMPTY, parents: groups })
  }

  /** The entity, or `undefined` when it does not exist. */
  async find(uid: EntityRef, tally?: Tally): Promise<Entity | undefined> {
    await this.#load([uid], tally)
    return this.#known.get(uidKey(uid))
  }

  /**
   * The decision. The policies run on what is loaded; a run that read something not loaded yet is discarded, what
   * it read is loaded, and the policies run again. A principal or resource that does not exist is a deny.
   */
  async evaluate(request: AuthzRequest, policies: readonly PolicyEntry[], tally?: Tally): Promise<AuthzResult> {
    const subjects = [request.principal, request.resource]
    await this.#load(subjects, tally)
    if (subjects.some((uid) => !this.#known.get(uidKey(uid)))) return { decision: "deny", determining: [], errors: [] }
    return this.settle((entities) => evaluate(request, policies, entities), tally)
  }

  /** Runs `read` until it reads nothing that is not loaded; what it returned before that is discarded. */
  async settle<T>(read: (entities: EntityStore) => T, tally?: Tally): Promise<T> {
    for (;;) {
      const unread = new Map<string, EntityRef>()
      const unwalked = new Map<string, EntityRef>()
      const result = read({ get: (uid) => this.#view(uid, unread, unwalked) })
      if (!unread.size && !unwalked.size) return result
      await Promise.all([this.#load(unread.values(), tally), this.#walk([...unwalked.values()], tally)])
    }
  }

  /** An entity whose getters note what a policy reads before it is loaded. */
  #view(uid: EntityRef, unread: Map<string, EntityRef>, unwalked: Map<string, EntityRef>): Entity | undefined {
    const key = uidKey(uid)
    const action = this.#actions.get(key)
    if (action) return action
    const entity = this.#known.get(key)
    if (!entity && this.#known.has(key)) return undefined
    const walked = this.#walked.has(key) || !this.#hasParents(uid)
    return {
      uid,
      get attrs() {
        if (!entity) unread.set(key, uid)
        return entity?.attrs ?? EMPTY
      },
      get tags() {
        if (!entity) unread.set(key, uid)
        return entity?.tags ?? EMPTY
      },
      get parents() {
        if (!walked) unwalked.set(key, uid)
        return (walked && entity?.parents) || []
      },
    }
  }

  #hasParents(uid: EntityRef): boolean {
    return (this.#types.get(uid.type)?.ancestors.size ?? 0) > 0
  }

  async #load(uids: Iterable<EntityRef>, tally?: Tally): Promise<void> {
    const pending = new Set<Promise<void>>()
    for (const uid of uids) {
      const loading = this.#request(uid, tally)
      if (loading) pending.add(loading)
    }
    await Promise.all(pending)
  }

  #request(uid: EntityRef, tally?: Tally): Promise<void> | undefined {
    const key = uidKey(uid)
    if (this.#known.has(key)) return undefined
    const held = this.#loading.get(key)
    if (held) return held
    const type = this.#types.get(uid.type)
    const source = this.#sources.get(uid.type)
    if (!type || !source) {
      if (type && (type.attributes.size || type.ancestors.size || type.tags))
        throw new DiagnosticError(HAMUR_E2301, { type: JSON.stringify(uid.type) })
      const exists = type !== undefined && (!type.enum || type.enum.includes(uid.id))
      this.#known.set(key, exists ? { uid, attrs: EMPTY, parents: [] } : undefined)
      return undefined
    }
    let batch = this.#batches.get(uid.type)
    if (!batch) {
      const ids = new Set<string>()
      const done = Promise.resolve().then(() => {
        this.#batches.delete(uid.type)
        return this.#read(uid.type, source, ids)
      })
      done.catch(() => {})
      this.#batches.set(uid.type, (batch = { ids, done }))
    }
    batch.ids.add(uid.id)
    if (tally) tally.entities++
    this.#loading.set(key, batch.done)
    return batch.done
  }

  async #read(
    type: string,
    { read, holder }: { read: Source; holder: unknown },
    ids: ReadonlySet<string>,
  ): Promise<void> {
    this.#requested += ids.size
    if (this.#requested > MAX_ENTITIES) throw new DiagnosticError(HAMUR_E2302, { max: MAX_ENTITIES })
    const found = new Map<string, Entity>()
    const returned = await withinAuthz("source", this.#event, () =>
      read.call(holder, [...ids], { event: this.#event }, this.#types.get(type)!),
    )
    if (typeof (returned as Iterable<unknown> | null | undefined)?.[Symbol.iterator] !== "function")
      throw new DiagnosticError(
        "HAMUR_E2303",
        `entity source ${type} returned ${shown(returned)}, which is not a list of entities`,
      )
    for (const data of returned as Iterable<unknown>) {
      if (data instanceof Promise) {
        data.catch(() => {})
        throw new DiagnosticError(
          "HAMUR_E2303",
          `entity source ${type} returned a list of promises; await them with Promise.all`,
        )
      }
      const id = isObject(data) ? data.id : undefined
      if (!isObject(data) || typeof id !== "string")
        throw new DiagnosticError(
          "HAMUR_E2303",
          `entity source ${type} returned an entity with id = ${shown(id)}; an id is a string`,
        )
      if (!ids.has(id)) continue
      if (found.has(id))
        throw new DiagnosticError(
          "HAMUR_E2303",
          `entity source ${type} returned ${formatUid({ type, id })} more than once`,
        )
      found.set(id, this.#entity(type, id, data))
    }
    for (const id of ids) {
      const key = uidKey({ type, id })
      this.#known.set(key, found.get(id))
      this.#loading.delete(key)
    }
  }

  #entity(type: string, id: string, data: Record<string, unknown>): Entity {
    const uid = { type, id }
    const declared = this.#types.get(type)!
    const returned = `entity source ${type} returned ${formatUid(uid)} with`
    const convert = (what: string) => (name: string, value: unknown, expected: CedarType) => {
      try {
        return toValue(value, expected, this.#types)
      } catch (error) {
        if (!(error instanceof Mismatch)) throw error
        const reason = error.notInteger ? "a Long is an integer" : `the schema declares ${show(expected)}`
        throw new DiagnosticError(
          "HAMUR_E2304",
          `${returned} ${what} ${JSON.stringify(name)} = ${shown(value)}; ${reason}`,
        )
      }
    }

    // A value of another shape must not read as absent: an absent fact can silence a forbid.
    if (!isPlain(data))
      throw new DiagnosticError("HAMUR_E2304", `${returned} a class of its own; an entity is a plain object`)
    const unknown = Object.keys(data).find((key) => !ENTITY_KEYS.includes(key) && data[key] !== undefined)
    if (unknown !== undefined)
      throw new DiagnosticError(
        "HAMUR_E2304",
        `${returned} ${JSON.stringify(unknown)}; an entity has ${ENTITY_KEYS.join(", ")}`,
      )
    const { attrs, parents: listed = [], tags: tagged = {} } = data
    if (!isPlain(attrs))
      throw new DiagnosticError("HAMUR_E2304", `${returned} attrs = ${shown(attrs)}, which is not a plain object`)
    if (!Array.isArray(listed))
      throw new DiagnosticError("HAMUR_E2304", `${returned} parents = ${shown(listed)}, which is not an array`)
    if (!isPlain(tagged))
      throw new DiagnosticError("HAMUR_E2304", `${returned} tags = ${shown(tagged)}, which is not a plain object`)

    for (const [name, value] of Object.entries(attrs))
      if (value !== undefined && !declared.attributes.has(name))
        throw new DiagnosticError(
          "HAMUR_E2304",
          `${returned} attribute ${JSON.stringify(name)}; the schema declares no such attribute`,
        )

    const tags = new Map<string, Value>()
    for (const [name, value] of Object.entries(tagged)) {
      if (!declared.tags)
        throw new DiagnosticError("HAMUR_E2304", `${returned} tag ${JSON.stringify(name)}; the schema declares no tags`)
      tags.set(name, convert("tag")(name, value, declared.tags))
    }

    const parents = Array.from(listed, (parent: unknown) => {
      if (!isRef(parent) || !declared.ancestors.has(parent.type))
        throw new DiagnosticError(
          "HAMUR_E2304",
          `${returned} parent ${isRef(parent) ? formatUid(parent) : shown(parent)}; ${type} is in [${[...declared.ancestors].join(", ")}]`,
        )
      return { type: parent.type, id: parent.id }
    })
    return { uid, attrs: toRecord(attrs, declared.attributes, this.#types, convert("attribute")), parents, tags }
  }

  /** Loads the parent chains of `roots` together, one round per level. */
  async #walk(roots: readonly EntityRef[], tally?: Tally): Promise<void> {
    let walks = roots.map((root) => ({ root, seen: new Set([uidKey(root)]), level: [root] }))
    for (let depth = 1; walks.length; depth++) {
      await this.#load(
        walks.flatMap((walk) => walk.level),
        tally,
      )
      walks = walks.filter((walk) => {
        const next: EntityRef[] = []
        for (const uid of walk.level)
          for (const parent of this.#known.get(uidKey(uid))?.parents ?? []) {
            const key = uidKey(parent)
            if (walk.seen.has(key)) continue
            walk.seen.add(key)
            next.push(parent)
          }
        if (next.length && depth > MAX_DEPTH)
          throw new DiagnosticError(HAMUR_E2305, { entity: formatUid(walk.root), max: MAX_DEPTH })
        walk.level = next.filter((uid) => this.#hasParents(uid))
        if (walk.level.length) return true
        for (const key of walk.seen) this.#walked.add(key)
        return false
      })
    }
  }
}

/** The request's entities, made at its first check and again after a mutation. */
export async function requestEntities(event: HamurEvent): Promise<RequestEntities> {
  const part = requestStore()?.authz
  if (part)
    throw new DiagnosticError(
      "HAMUR_E2298",
      `${PARTS[part]} ran an authorization check, which waits for it; read the data without a check`,
    )
  return memoized(event, loadEntities, "", () => loadEntities(event))
}

async function loadEntities(event: HamurEvent): Promise<RequestEntities> {
  const [definitions, { default: set }] = await Promise.all([entityDefinitions(), authzModules().policies()])
  return new RequestEntities(event, definitions, set)
}
