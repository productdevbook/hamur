import {
  getCedarSDKVersion,
  isAuthorized,
  validate as cedarValidate,
  type AuthorizationAnswer,
  type AuthorizationCall,
  type ValidationAnswer,
  type ValidationCall,
} from "@cedar-policy/cedar-wasm/nodejs"
import { expect, test } from "bun:test"
import { join } from "node:path"
import {
  createEntityStore,
  evaluate,
  type AuthzResult,
  type Entity,
  type EntityStore,
  type PolicyEntry,
} from "./evaluate.ts"
import { callFunction } from "./extensions.ts"
import { parsePolicies, type Policy } from "./parse.ts"
import { parseSchema } from "./schema.ts"
import { resolveSchema, validatePolicies, type CedarType, type ResolvedSchema } from "./validate.ts"
import { CedarSet, formatUid, type CedarRecord, type EntityRef, type Value } from "./values.ts"

type Json = null | boolean | bigint | string | Json[] | { [key: string]: Json }

class RawJson {
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}

const isObject = (json: Json): json is { [key: string]: Json } =>
  typeof json === "object" && json !== null && !Array.isArray(json)

function parseJson(text: string): Json {
  let at = 0
  const STRING = /"(?:[^"\\]|\\.)*"/y
  const NUMBER = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y
  const space = () => {
    while (at < text.length && " \t\n\r".includes(text[at]!)) at++
  }
  const fail = (): never => {
    throw new SyntaxError(`invalid JSON at ${at}: ${text.slice(at, at + 20)}`)
  }
  const take = (char: string) => {
    space()
    if (text[at] !== char) fail()
    at++
  }
  const string = (): string => {
    space()
    STRING.lastIndex = at
    const match = STRING.exec(text) ?? fail()
    at += match[0].length
    return JSON.parse(match[0]) as string
  }
  const value = (): Json => {
    space()
    const char = text[at]
    if (char === "{") {
      at++
      const out: { [key: string]: Json } = Object.create(null)
      space()
      if (text[at] === "}") {
        at++
        return out
      }
      for (;;) {
        const key = string()
        take(":")
        out[key] = value()
        space()
        if (text[at] !== ",") break
        at++
      }
      take("}")
      return out
    }
    if (char === "[") {
      at++
      const out: Json[] = []
      space()
      if (text[at] === "]") {
        at++
        return out
      }
      for (;;) {
        out.push(value())
        space()
        if (text[at] !== ",") break
        at++
      }
      take("]")
      return out
    }
    if (char === '"') return string()
    for (const [word, result] of [
      ["true", true],
      ["false", false],
      ["null", null],
    ] as const) {
      if (text.startsWith(word, at)) {
        at += word.length
        return result
      }
    }
    NUMBER.lastIndex = at
    const match = NUMBER.exec(text) ?? fail()
    if (/[.eE]/.test(match[0])) throw new SyntaxError(`Cedar has no fractional numbers: ${match[0]}`)
    at += match[0].length
    return BigInt(match[0])
  }
  const result = value()
  space()
  if (at !== text.length) fail()
  return result
}

const nativeStringify = JSON.stringify.bind(JSON)

function stringify(value: unknown): string {
  if (value instanceof RawJson) return value.text
  if (typeof value === "bigint") return String(value)
  if (Array.isArray(value)) return `[${value.map(stringify).join(",")}]`
  if (typeof value === "object" && value !== null)
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => `${nativeStringify(key)}:${stringify(item)}`)
      .join(",")}}`
  return nativeStringify(value) ?? "null"
}

// cedar-wasm hands its argument to the module through JSON.stringify, which cannot write a Long beyond 2^53.
function lossless<T>(run: () => T): T {
  const native = JSON.stringify
  JSON.stringify = ((value: unknown) => stringify(value)) as typeof JSON.stringify
  try {
    return run()
  } finally {
    JSON.stringify = native
  }
}

const EXTENSION_FUNCTION = { decimal: "decimal", ipaddr: "ip", datetime: "datetime", duration: "duration" } as const

function uidOf(json: Json): EntityRef {
  const inner = isObject(json) && "__entity" in json ? json.__entity! : json
  if (!isObject(inner) || typeof inner.type !== "string" || typeof inner.id !== "string")
    throw new Error(`not an entity: ${stringify(json)}`)
  return { type: inner.type, id: inner.id }
}

function toValue(json: Json, type: CedarType | undefined): Value {
  if (typeof json === "boolean" || typeof json === "bigint") return json
  if (typeof json === "string")
    return type?.kind === "extension" ? callFunction(EXTENSION_FUNCTION[type.name], [json]) : json
  if (json === null) throw new Error("null is not a Cedar value")
  if (Array.isArray(json))
    return new CedarSet(json.map((item) => toValue(item, type?.kind === "set" ? type.element : undefined)))
  if ("__entity" in json) return uidOf(json)
  if ("__extn" in json) {
    const call = json.__extn
    if (!isObject(call) || typeof call.fn !== "string") throw new Error(`not an extension value: ${stringify(json)}`)
    const args = Array.isArray(call.args) ? call.args : [call.arg ?? null]
    return callFunction(
      call.fn,
      args.map((arg) => toValue(arg, undefined)),
    )
  }
  if (type?.kind === "entity") return uidOf(json)
  return toRecord(json, type)
}

function toRecord(json: Json, type: CedarType | undefined): CedarRecord {
  if (!isObject(json)) throw new Error(`not a record: ${stringify(json)}`)
  const attributes = type?.kind === "record" ? type.attributes : undefined
  return new Map(Object.entries(json).map(([key, item]) => [key, toValue(item, attributes?.get(key)?.type)]))
}

function hamurStore(entities: Json, schema: ResolvedSchema): EntityStore {
  if (!Array.isArray(entities)) throw new Error("the entities are not a list")
  const actions: Entity[] = [...schema.actions.values()].map((action) => ({
    uid: { type: action.type, id: action.id },
    attrs: new Map(),
    parents: [...action.ancestors].flatMap((text) => {
      const parent = schema.actions.get(text)
      return parent ? [{ type: parent.type, id: parent.id }] : []
    }),
  }))
  const given: Entity[] = []
  for (const json of entities) {
    if (!isObject(json)) throw new Error(`not an entity: ${stringify(json)}`)
    const uid = uidOf(json.uid ?? null)
    if (schema.actions.has(formatUid(uid))) continue
    const type = schema.entityTypes.get(uid.type)
    const recordType: CedarType | undefined = type && { kind: "record", attributes: type.attributes }
    const tags = json.tags
    const entity: Entity = {
      uid,
      attrs: toRecord(json.attrs ?? Object.create(null), recordType),
      parents: Array.isArray(json.parents) ? json.parents.map(uidOf) : [],
      ...(isObject(tags ?? null)
        ? {
            tags: new Map(
              Object.entries(tags as { [key: string]: Json }).map(([key, item]) => [
                key,
                toValue(item, type?.tags ?? undefined),
              ]),
            ),
          }
        : {}),
    }
    given.push(entity)
  }
  return createEntityStore([...actions, ...given])
}

interface CaseRequest {
  readonly principal: Json
  readonly action: Json
  readonly resource: Json
  readonly context: Json
  readonly validateRequest: boolean
}

interface CaseInput {
  readonly schema: string
  readonly policies: string
  readonly entities: Json
  readonly entitiesText?: string
  readonly requests: readonly CaseRequest[]
}

type Verdict =
  { readonly refused: string } | { readonly failing: readonly string[]; readonly reasons: readonly string[] }

const sorted = (ids: Iterable<string>) => [...new Set(ids)].sort()
const showVerdict = (verdict: Verdict) =>
  "refused" in verdict
    ? `refused (${verdict.refused})`
    : `failing ${showIds(verdict.failing)} (${verdict.reasons.join("; ")})`
const showIds = (ids: readonly string[]) => `[${ids.join(", ")}]`

function cedarVerdict(input: CaseInput): Verdict {
  const call: ValidationCall = {
    validationSettings: { mode: "strict" },
    schema: input.schema,
    policies: { staticPolicies: input.policies },
  }
  const answer: ValidationAnswer = lossless(() => cedarValidate(call))
  if (answer.type === "failure") return { refused: answer.errors.map((error) => error.message).join("; ") }
  return {
    failing: sorted(answer.validationErrors.map((error) => error.policyId)),
    reasons: sorted(answer.validationErrors.map(({ policyId, error }) => `${policyId}: ${error.message}`)),
  }
}

interface Prepared {
  readonly schema: ResolvedSchema
  readonly policies: readonly PolicyEntry[]
  readonly verdict: Verdict
}

function hamurPrepare(input: CaseInput): Prepared | { readonly refused: string } {
  let policies: readonly Policy[]
  let schema: ResolvedSchema
  try {
    policies = parsePolicies(input.policies, "policies.cedar")
    const resolved = resolveSchema([parseSchema(input.schema, "schema.cedarschema")])
    if (resolved.errors.length) return { refused: resolved.errors.map((error) => error.message).join("; ") }
    schema = resolved.schema
  } catch (error) {
    return { refused: (error as Error).message }
  }
  const ids = new Map(policies.map((policy, index) => [policy, `policy${index}`]))
  const errors = validatePolicies(schema, policies, (policy) => ids.get(policy)!)
  return {
    schema,
    policies: policies.map((policy) => ({ id: ids.get(policy)!, policy })),
    verdict: {
      failing: sorted(errors.flatMap((error) => (error.policy === null ? [] : [error.policy]))),
      reasons: errors.map((error) => `${error.policy}: ${error.reason}`),
    },
  }
}

interface Comparison {
  readonly differences: string[]
  readonly refused: string | null
}

function compare(input: CaseInput): Comparison {
  const differences: string[] = []
  const cedar = cedarVerdict(input)
  const hamur = hamurPrepare(input)
  const hamurVerdict = "schema" in hamur ? hamur.verdict : hamur
  if (
    "refused" in cedar !== "refused" in hamurVerdict ||
    ("failing" in cedar && "failing" in hamurVerdict && showIds(cedar.failing) !== showIds(hamurVerdict.failing))
  )
    differences.push(`validation: Cedar ${showVerdict(cedar)}, Hamur ${showVerdict(hamurVerdict)}`)
  if ("refused" in cedar || !("schema" in hamur)) return { differences, refused: null }
  const { schema, policies } = hamur

  let store: EntityStore
  try {
    store = hamurStore(input.entities, schema)
  } catch (error) {
    differences.push(`entities: Hamur could not read them: ${(error as Error).message}`)
    return { differences, refused: null }
  }
  let refused: string | null = null
  for (const [index, request] of input.requests.entries()) {
    const call = {
      principal: request.principal,
      action: request.action,
      resource: request.resource,
      context: request.context,
      schema: input.schema,
      validateRequest: request.validateRequest,
      policies: { staticPolicies: input.policies },
      entities: input.entitiesText === undefined ? input.entities : new RawJson(input.entitiesText),
    } as unknown as AuthorizationCall
    const answer: AuthorizationAnswer = lossless(() => isAuthorized(call))
    if (answer.type === "failure") {
      refused ??= `Cedar refused request ${index}: ${answer.errors.map((error) => error.message).join("; ")}`
      continue
    }
    let result: AuthzResult
    try {
      const action = uidOf(request.action)
      const contextType = schema.actions.get(formatUid(action))?.appliesTo?.context
      result = evaluate(
        {
          principal: uidOf(request.principal),
          action,
          resource: uidOf(request.resource),
          context: toRecord(request.context, contextType),
        },
        policies,
        store,
      )
    } catch (error) {
      differences.push(`request ${index}: Hamur threw ${(error as Error).message}`)
      continue
    }
    const expected = answer.response
    const reason = sorted(expected.diagnostics.reason)
    const errors = sorted(expected.diagnostics.errors.map((error) => error.policyId))
    const erring = sorted(result.errors.map((error) => error.policy))
    if (
      expected.decision !== result.decision ||
      showIds(reason) !== showIds(result.determining) ||
      showIds(errors) !== showIds(erring)
    )
      differences.push(
        `request ${index}: Cedar ${expected.decision} ${showIds(reason)} erring ${showIds(errors)} ` +
          `(${expected.diagnostics.errors.map((error) => `${error.policyId}: ${error.error.message}`).join("; ")}), ` +
          `Hamur ${result.decision} ${showIds(result.determining)} erring ${showIds(erring)} ` +
          `(${result.errors.map((error) => `${error.policy}: ${error.message}`).join("; ")})`,
      )
  }
  return { differences, refused }
}

const CORPUS = join(import.meta.dir, "corpus")

async function readCase(path: string, read: (path: string) => Promise<string>): Promise<CaseInput> {
  const spec = parseJson(await read(path))
  if (!isObject(spec) || !Array.isArray(spec.requests)) throw new Error(`${path} is not a corpus case`)
  const entitiesText = await read(spec.entities as string)
  return {
    schema: await read(spec.schema as string),
    policies: await read(spec.policies as string),
    entities: parseJson(entitiesText),
    entitiesText,
    requests: spec.requests.map((request) => {
      if (!isObject(request)) throw new Error(`${path}: a request is not an object`)
      return {
        principal: request.principal ?? null,
        action: request.action ?? null,
        resource: request.resource ?? null,
        context: request.context ?? Object.create(null),
        validateRequest: request.validateRequest !== false,
      }
    }),
  }
}

async function runCorpus(paths: readonly string[], read: (path: string) => Promise<string>): Promise<string[]> {
  const found: string[] = []
  for (const path of paths) {
    const { differences, refused } = compare(await readCase(path, read))
    for (const difference of differences) found.push(`${path}: ${difference}`)
    if (refused) found.push(`${path}: ${refused}`)
  }
  return found
}

const tarball = new Bun.Archive(await Bun.file(join(CORPUS, "corpus-tests.tar.gz")).bytes())
const archived = new Map([...(await tarball.files())].map(([path, file]) => [path.replace(/^\.\//, ""), file]))
const readArchived = (path: string) => {
  const file = archived.get(path)
  if (!file) throw new Error(`${path} is not in corpus-tests.tar.gz`)
  return file.text()
}
const generatedCases = [...archived.keys()].filter((path) => /^corpus-tests\/[0-9a-f]+\.json$/.test(path)).sort()
const handwrittenCases = [...new Bun.Glob("tests/*/*.json").scanSync({ cwd: CORPUS })].sort()
const readVendored = (path: string) => Bun.file(join(CORPUS, path)).text()

test("the oracle is Cedar 4.15.0 and the corpus is complete", () => {
  expect(getCedarSDKVersion()).toBe("4.15.0")
  expect(generatedCases.length).toBe(5485)
  expect(handwrittenCases.length).toBe(22)
})

test("Cedar's handwritten integration cases", async () => {
  expect(await runCorpus(handwrittenCases, readVendored)).toEqual([])
})

const CORPUS_CHUNK = 250
for (let start = 0; start < generatedCases.length; start += CORPUS_CHUNK) {
  const chunk = generatedCases.slice(start, start + CORPUS_CHUNK)
  test(`Cedar's generated corpus, cases ${start + 1}–${start + chunk.length}`, async () => {
    expect(await runCorpus(chunk, readArchived)).toEqual([])
  }, 120_000)
}

interface Rng {
  int(count: number): number
  chance(probability: number): boolean
  pick<T>(items: readonly T[]): T
  subset<T>(items: readonly T[], probability: number): T[]
}

function createRng(seed: number): Rng {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    int: (count) => Math.floor(next() * count),
    chance: (probability) => next() < probability,
    pick: (items) => items[Math.floor(next() * items.length)]!,
    subset: (items, probability) => items.filter(() => next() < probability),
  }
}

type ExtensionName = "decimal" | "ipaddr" | "datetime" | "duration"

type GenType =
  | { readonly k: "Bool" }
  | { readonly k: "Long" }
  | { readonly k: "String" }
  | { readonly k: "Set"; readonly element: GenType }
  | { readonly k: "Entity"; readonly name: string }
  | { readonly k: "Record"; readonly attrs: readonly GenAttr[] }
  | { readonly k: "Ext"; readonly name: ExtensionName }

interface GenAttr {
  readonly name: string
  readonly type: GenType
  readonly required: boolean
}

interface GenEntityType {
  readonly name: string
  readonly parents: readonly string[]
  readonly attrs: readonly GenAttr[]
  readonly tags: GenType | null
}

interface GenAction {
  readonly id: string
  readonly parents: string[]
  readonly appliesTo: {
    readonly principals: readonly string[]
    readonly resources: readonly string[]
    readonly context: readonly GenAttr[]
  } | null
}

interface GenSchema {
  readonly types: readonly GenEntityType[]
  readonly actions: readonly GenAction[]
}

interface Node {
  readonly parts: readonly (string | Node)[]
}

interface GenPolicy {
  readonly effect: "permit" | "forbid"
  readonly principal: string
  readonly action: string
  readonly resource: string
  readonly conditions: readonly { readonly kind: "when" | "unless"; readonly body: Node }[]
}

interface GenCase {
  readonly schema: GenSchema
  readonly entities: readonly Json[]
  readonly policies: readonly GenPolicy[]
  readonly requests: readonly CaseRequest[]
}

const BOOL: GenType = { k: "Bool" }
const LONG: GenType = { k: "Long" }
const STRING: GenType = { k: "String" }
const ext = (name: ExtensionName): GenType => ({ k: "Ext", name })
const setOf = (element: GenType): GenType => ({ k: "Set", element })
const entityOf = (name: string): GenType => ({ k: "Entity", name })

const ENUM = "E"
const ENUM_CHOICES = ["x", "y"]
const IDS = ["0", "1", "2"]
const LONGS = [0n, 1n, 2n, -1n, 42n, 9223372036854775807n, -9223372036854775808n, 4611686018427387904n]
const STRINGS = ["", "a", "ab", "a*b", "*", "é", "日本", "😀", "x\ny", "A"]
const PATTERNS = ['"*"', '"a*"', '"*b"', '"a*b"', '""', '"a\\*b"', '"*😀*"']
const TAG_KEYS = ["t", "u"]
const EXTENSIONS: Record<ExtensionName, { fn: string; valid: readonly string[]; invalid: readonly string[] }> = {
  decimal: {
    fn: "decimal",
    valid: ["0.0", "1.5", "-2.25", "123.4567", "922337203685477.5807"],
    invalid: ["1.23456", "1"],
  },
  ipaddr: {
    fn: "ip",
    valid: ["127.0.0.1", "10.0.0.0/8", "192.168.1.1/24", "::1", "ff00::/8", "224.0.0.1"],
    invalid: ["1.2.3", "01.2.3.4", "::ffff:1.2.3.4"],
  },
  datetime: {
    fn: "datetime",
    valid: [
      "2024-01-01",
      "2024-01-01T00:00:00Z",
      "2024-02-29T12:34:56.789Z",
      "1970-01-01T00:00:00+0130",
      "2023-12-31T23:59:59-0800",
    ],
    invalid: ["2024-13-01", "24-01-01"],
  },
  duration: { fn: "duration", valid: ["1h", "-30m", "1d2h3m4s5ms", "0ms", "15s"], invalid: ["1x", ""] },
}
const EXTENSION_NAMES = Object.keys(EXTENSIONS) as ExtensionName[]

const n = (...parts: (string | Node)[]): Node => ({ parts })
const render = (node: Node): string =>
  node.parts.map((part) => (typeof part === "string" ? part : render(part))).join("")

function typeText(type: GenType): string {
  switch (type.k) {
    case "Set":
      return `Set<${typeText(type.element)}>`
    case "Entity":
    case "Ext":
      return type.name
    case "Record":
      return type.attrs.length
        ? `{ ${type.attrs.map((attr) => `${attr.name}${attr.required ? "" : "?"}: ${typeText(attr.type)}`).join(", ")} }`
        : "{}"
    default:
      return type.k
  }
}

const sameType = (left: GenType, right: GenType) => typeText(left) === typeText(right)

function schemaText(schema: GenSchema): string {
  const lines = [`entity ${ENUM} enum [${ENUM_CHOICES.map((choice) => JSON.stringify(choice)).join(", ")}];`]
  for (const type of schema.types) {
    const parents = type.parents.length ? ` in [${type.parents.join(", ")}]` : ""
    const shape = type.attrs.length ? ` = ${typeText({ k: "Record", attrs: type.attrs })}` : ""
    const tags = type.tags ? ` tags ${typeText(type.tags)}` : ""
    lines.push(`entity ${type.name}${parents}${shape}${tags};`)
  }
  for (const action of schema.actions) {
    const parents = action.parents.length
      ? ` in [${action.parents.map((parent) => JSON.stringify(parent)).join(", ")}]`
      : ""
    const appliesTo = action.appliesTo
      ? ` appliesTo { principal: [${action.appliesTo.principals.join(", ")}], resource: [${action.appliesTo.resources.join(", ")}], context: ${typeText({ k: "Record", attrs: action.appliesTo.context })} }`
      : ""
    lines.push(`action ${JSON.stringify(action.id)}${parents}${appliesTo};`)
  }
  return lines.join("\n")
}

const policyText = (policy: GenPolicy) =>
  `${policy.effect} (${policy.principal}, ${policy.action}, ${policy.resource})` +
  policy.conditions.map((condition) => ` ${condition.kind} { ${render(condition.body)} }`).join("") +
  ";"

function attrType(rng: Rng, typeNames: readonly string[], depth: number): GenType {
  const entityNames = [...typeNames, ENUM]
  const options: (() => GenType)[] = [
    () => BOOL,
    () => LONG,
    () => STRING,
    () => setOf(rng.pick([LONG, STRING, entityOf(rng.pick(entityNames))])),
    () => entityOf(rng.pick(entityNames)),
    () => ext(rng.pick(EXTENSION_NAMES)),
  ]
  if (depth > 0) options.push(() => ({ k: "Record", attrs: genAttrs(rng, typeNames, ["x", "y"], 0) }))
  return rng.pick(options)()
}

const genAttrs = (rng: Rng, typeNames: readonly string[], names: readonly string[], depth: number): GenAttr[] =>
  rng.subset(names, 0.5).map((name) => ({ name, type: attrType(rng, typeNames, depth), required: rng.chance(0.7) }))

function nonEmpty<T>(rng: Rng, items: readonly T[]): T[] {
  const chosen = rng.subset(items, 0.5)
  return chosen.length ? chosen : [rng.pick(items)]
}

function genSchema(rng: Rng): GenSchema {
  const names = ["A", "B", "C", "D"].slice(0, 2 + rng.int(3))
  const types = names.map((name, index) => ({
    name,
    // A type's parents come before it, so every generated store is acyclic: Cedar's store refuses a cycle.
    parents: rng.subset(names.slice(0, index), 0.4),
    attrs: genAttrs(rng, names, ["a", "b", "c", "d"], 1),
    tags: rng.chance(0.3) ? attrType(rng, names, 0) : null,
  }))
  const actions: GenAction[] = ["a0", "a1", "a2"].slice(0, 1 + rng.int(3)).map((id) => ({
    id,
    parents: [],
    appliesTo: {
      principals: nonEmpty(rng, names),
      resources: nonEmpty(rng, names),
      context: genAttrs(rng, names, ["c", "d", "e"], 1),
    },
  }))
  if (rng.chance(0.5)) {
    for (const action of actions) if (rng.chance(0.5)) action.parents.push("g")
    actions.push({ id: "g", parents: [], appliesTo: null })
  }
  return { types, actions }
}

function valueJson(rng: Rng, type: GenType): Json {
  switch (type.k) {
    case "Bool":
      return rng.chance(0.5)
    case "Long":
      return rng.pick(LONGS)
    case "String":
      return rng.pick(STRINGS)
    case "Set":
      return Array.from({ length: rng.int(3) }, () => valueJson(rng, type.element))
    case "Entity":
      return { __entity: { type: type.name, id: rng.pick(type.name === ENUM ? ENUM_CHOICES : IDS) } }
    case "Record":
      return recordJson(rng, type.attrs)
    case "Ext":
      return { __extn: { fn: EXTENSIONS[type.name].fn, arg: rng.pick(EXTENSIONS[type.name].valid) } }
  }
}

const recordJson = (rng: Rng, attrs: readonly GenAttr[]): Json =>
  Object.fromEntries(
    attrs.filter((attr) => attr.required || rng.chance(0.5)).map((attr) => [attr.name, valueJson(rng, attr.type)]),
  )

function genEntities(rng: Rng, schema: GenSchema): Json[] {
  const present = new Map<string, string[]>()
  const entities: Json[] = []
  for (const type of schema.types) {
    const ids = rng.subset(IDS, 0.7)
    present.set(type.name, ids)
    for (const id of ids) {
      const parents: Json[] = type.parents.flatMap((parent) =>
        rng.subset(present.get(parent) ?? [], 0.5).map((parentId) => ({ type: parent, id: parentId })),
      )
      if (type.parents.length && rng.chance(0.1)) parents.push({ type: rng.pick(type.parents), id: "9" })
      const entity: { [key: string]: Json } = {
        uid: { type: type.name, id },
        attrs: recordJson(rng, type.attrs),
        parents,
      }
      const tags = type.tags
      if (tags) entity.tags = Object.fromEntries(rng.subset(TAG_KEYS, 0.5).map((key) => [key, valueJson(rng, tags)]))
      entities.push(entity)
    }
  }
  return entities
}

function genRequest(rng: Rng, schema: GenSchema): CaseRequest {
  const action = rng.pick(schema.actions.filter((candidate) => candidate.appliesTo))
  const appliesTo = action.appliesTo!
  return {
    principal: { type: rng.pick(appliesTo.principals), id: rng.pick(IDS) },
    action: { type: "Action", id: action.id },
    resource: { type: rng.pick(appliesTo.resources), id: rng.pick(IDS) },
    context: recordJson(rng, appliesTo.context),
    validateRequest: true,
  }
}

class ExprGen {
  readonly rng: Rng
  readonly schema: GenSchema
  readonly typeNames: readonly string[]

  constructor(rng: Rng, schema: GenSchema) {
    this.rng = rng
    this.schema = schema
    this.typeNames = schema.types.map((type) => type.name)
  }

  entityType(): GenType {
    return entityOf(this.rng.chance(0.1) ? ENUM : this.rng.pick(this.typeNames))
  }

  anyType(): GenType {
    const { rng } = this
    return rng.pick<() => GenType>([
      () => BOOL,
      () => LONG,
      () => STRING,
      () => setOf(rng.pick([LONG, STRING, this.entityType()])),
      () => this.entityType(),
      () => ext(rng.pick(EXTENSION_NAMES)),
      () => ({ k: "Record", attrs: [{ name: "x", type: LONG, required: true }] }),
    ])()
  }

  uidText(typeName: string): string {
    const { rng } = this
    if (typeName === ENUM) return `${ENUM}::${JSON.stringify(rng.chance(0.9) ? rng.pick(ENUM_CHOICES) : "z")}`
    return `${typeName}::${JSON.stringify(rng.chance(0.95) ? rng.pick(IDS) : "9")}`
  }

  literal(type: GenType): Node {
    const { rng } = this
    switch (type.k) {
      case "Bool":
        return n(rng.pick(["true", "false"]))
      case "Long":
        return n(String(rng.pick(LONGS)))
      case "String":
        return n(JSON.stringify(rng.pick(STRINGS)))
      case "Set": {
        if (rng.chance(0.05)) return n("[]")
        const items = Array.from({ length: 1 + rng.int(2) }, () => this.literal(type.element))
        return n("[", ...items.flatMap((item, index) => (index ? [", ", item] : [item])), "]")
      }
      case "Entity":
        return n(this.uidText(type.name))
      case "Record":
        return this.record(type.attrs, (attr) => this.literal(attr.type))
      case "Ext": {
        const { fn, valid, invalid } = EXTENSIONS[type.name]
        return n(`${fn}(${JSON.stringify(rng.chance(0.95) ? rng.pick(valid) : rng.pick(invalid))})`)
      }
    }
  }

  record(attrs: readonly GenAttr[], value: (attr: GenAttr) => Node): Node {
    const entries = attrs.filter((attr) => attr.required || this.rng.chance(0.5))
    return n("{", ...entries.flatMap((attr, index) => [index ? ", " : "", `${attr.name}: `, value(attr)]), "}")
  }

  base(typeName: string, depth: number): Node {
    return depth <= 0 ? n(this.rng.pick(["principal", "resource"])) : this.expr(entityOf(typeName), depth - 1)
  }

  access(name: string): string {
    return this.rng.chance(0.8) ? `.${name}` : `[${JSON.stringify(name)}]`
  }

  attribute(type: GenType, depth: number): Node {
    const sources: (() => Node)[] = []
    for (const owner of this.schema.types) {
      for (const attr of owner.attrs) {
        if (sameType(attr.type, type)) sources.push(() => n(this.base(owner.name, depth), this.access(attr.name)))
        if (attr.type.k === "Record")
          for (const inner of attr.type.attrs)
            if (sameType(inner.type, type))
              sources.push(() => n(this.base(owner.name, depth), this.access(attr.name), this.access(inner.name)))
      }
      const tags = owner.tags
      if (tags && sameType(tags, type))
        sources.push(() => n(this.base(owner.name, depth), `.getTag(${JSON.stringify(this.rng.pick(TAG_KEYS))})`))
    }
    for (const action of this.schema.actions)
      for (const attr of action.appliesTo?.context ?? [])
        if (sameType(attr.type, type)) sources.push(() => n("context", this.access(attr.name)))
    return sources.length ? this.rng.pick(sources)() : this.literal(type)
  }

  leaf(type: GenType): Node {
    const { rng } = this
    if (type.k === "Entity" && rng.chance(0.5)) return n(rng.pick(["principal", "resource", "action"]))
    if (type.k === "Record" && rng.chance(0.2)) return n("context")
    return rng.chance(0.4) ? this.attribute(type, 0) : this.literal(type)
  }

  ifThen(type: GenType, depth: number): Node {
    return n("(if ", this.expr(BOOL, depth), " then ", this.expr(type, depth), " else ", this.expr(type, depth), ")")
  }

  has(depth: number): Node {
    const { rng } = this
    const owner = rng.pick(this.schema.types)
    const attr = owner.attrs.length ? rng.pick(owner.attrs) : null
    const name = attr?.name ?? "a"
    const base = rng.chance(0.15) ? n("context") : this.base(owner.name, depth)
    if (attr?.type.k === "Record" && attr.type.attrs.length && rng.chance(0.4))
      return n("(", base, ` has ${name}.${rng.pick(attr.type.attrs).name})`)
    return n("(", base, rng.chance(0.8) ? ` has ${name})` : ` has ${JSON.stringify(name)})`)
  }

  guarded(depth: number): Node {
    const { rng } = this
    const owner = rng.pick(this.schema.types)
    const base = this.base(owner.name, depth)
    if (owner.tags && rng.chance(0.3)) {
      const key = JSON.stringify(rng.pick(TAG_KEYS))
      return n("(", base, `.hasTag(${key}) && (`, base, `.getTag(${key}) == `, this.expr(owner.tags, depth), "))")
    }
    if (!owner.attrs.length) return this.has(depth)
    const attr = rng.pick(owner.attrs)
    const read = n(base, `.${attr.name}`)
    const test = attr.type.k === "Bool" ? read : n("(", read, " == ", this.expr(attr.type, depth), ")")
    return n("(", base, ` has ${attr.name} && `, test, ")")
  }

  bool(depth: number): Node {
    const { rng } = this
    const options: (() => Node)[] = [
      () => n("(!(", this.expr(BOOL, depth), "))"),
      () => n("(", this.expr(BOOL, depth), " && ", this.expr(BOOL, depth), ")"),
      () => n("(", this.expr(BOOL, depth), " || ", this.expr(BOOL, depth), ")"),
      () => {
        const type = this.anyType()
        return n("(", this.expr(type, depth), rng.pick([" == ", " != "]), this.expr(type, depth), ")")
      },
      () => {
        const type = rng.pick([LONG, LONG, ext("datetime"), ext("duration")])
        return n("(", this.expr(type, depth), rng.pick([" < ", " <= ", " > ", " >= "]), this.expr(type, depth), ")")
      },
      () => n("(", this.expr(STRING, depth), " like ", rng.pick(PATTERNS), ")"),
      () =>
        n(
          "(",
          this.expr(this.entityType(), depth),
          " in ",
          rng.chance(0.7) ? this.expr(this.entityType(), depth) : this.expr(setOf(this.entityType()), depth),
          ")",
        ),
      () => this.has(depth),
      () => this.guarded(depth),
      () => {
        const target = this.expr(this.entityType(), depth)
        const name = rng.chance(0.95) ? rng.pick(this.typeNames) : "Z"
        return rng.chance(0.3)
          ? n("(", target, ` is ${name} in `, this.expr(this.entityType(), depth), ")")
          : n("(", target, ` is ${name})`)
      },
      () => {
        const element = rng.pick([LONG, STRING, this.entityType()])
        return n("(", this.expr(setOf(element), depth), ".contains(", this.expr(element, depth), "))")
      },
      () => {
        const set = setOf(rng.pick([LONG, STRING, this.entityType()]))
        return n(
          "(",
          this.expr(set, depth),
          `.${rng.pick(["containsAll", "containsAny"])}(`,
          this.expr(set, depth),
          "))",
        )
      },
      () => n("(", this.expr(setOf(rng.pick([LONG, STRING])), depth), ".isEmpty())"),
      () => n("(", this.expr(this.entityType(), depth), `.hasTag(${JSON.stringify(rng.pick(TAG_KEYS))}))`),
      () =>
        n(
          "(",
          this.expr(ext("decimal"), depth),
          `.${rng.pick(["lessThan", "lessThanOrEqual", "greaterThan", "greaterThanOrEqual"])}(`,
          this.expr(ext("decimal"), depth),
          "))",
        ),
      () =>
        n("(", this.expr(ext("ipaddr"), depth), `.${rng.pick(["isIpv4", "isIpv6", "isLoopback", "isMulticast"])}())`),
      () => {
        const count = rng.chance(0.05) ? 0 : 1 + rng.int(3)
        const ranges = Array.from({ length: count }, () => this.expr(ext("ipaddr"), depth))
        return n(
          "(",
          this.expr(ext("ipaddr"), depth),
          ".isInRange(",
          ...ranges.flatMap((range, index) => (index ? [", ", range] : [range])),
          "))",
        )
      },
      () => this.attribute(BOOL, depth),
      () => this.ifThen(BOOL, depth),
    ]
    return rng.pick(options)()
  }

  expr(wanted: GenType, depth: number): Node {
    const { rng } = this
    const type = rng.chance(0.04) ? this.anyType() : wanted
    if (depth <= 0 || rng.chance(0.2)) return this.leaf(type)
    const next = depth - 1
    const common = [() => this.attribute(type, next), () => this.ifThen(type, next), () => this.leaf(type)]
    switch (type.k) {
      case "Bool":
        return this.bool(next)
      case "Long":
        return rng.pick([
          ...common,
          () => n("(", this.expr(LONG, next), rng.pick([" + ", " - ", " * "]), this.expr(LONG, next), ")"),
          () => n("(-(", this.expr(LONG, next), "))"),
          () =>
            n(
              "(",
              this.expr(ext("duration"), next),
              `.${rng.pick(["toMilliseconds", "toSeconds", "toMinutes", "toHours", "toDays"])}())`,
            ),
        ])()
      case "Set":
        return rng.pick([
          ...common,
          () => {
            const items = Array.from({ length: 1 + rng.int(2) }, () => this.expr(type.element, next))
            return n("[", ...items.flatMap((item, index) => (index ? [", ", item] : [item])), "]")
          },
        ])()
      case "Record":
        return rng.pick([...common, () => this.record(type.attrs, (attr) => this.expr(attr.type, next))])()
      case "Ext":
        if (type.name === "datetime")
          return rng.pick([
            ...common,
            () => n("(", this.expr(type, next), ".offset(", this.expr(ext("duration"), next), "))"),
            () => n("(", this.expr(type, next), ".toDate())"),
          ])()
        if (type.name === "duration")
          return rng.pick([
            ...common,
            () => n("(", this.expr(ext("datetime"), next), ".durationSince(", this.expr(ext("datetime"), next), "))"),
            () => n("(", this.expr(ext("datetime"), next), ".toTime())"),
          ])()
        return rng.pick(common)()
      default:
        return rng.pick(common)()
    }
  }

  scope(variable: "principal" | "resource"): string {
    const { rng } = this
    const typeName = () => (rng.chance(0.97) ? rng.pick(this.typeNames) : "Z")
    const roll = rng.int(100)
    if (roll < 40) return variable
    if (roll < 60) return `${variable} == ${this.uidText(typeName())}`
    if (roll < 75) return `${variable} in ${this.uidText(typeName())}`
    if (roll < 90) return `${variable} is ${typeName()}`
    return `${variable} is ${typeName()} in ${this.uidText(typeName())}`
  }

  actionScope(): string {
    const { rng } = this
    const ids = [...this.schema.actions.map((action) => action.id), ...(rng.chance(0.05) ? ["zz"] : [])]
    const uid = (id: string) => `Action::${JSON.stringify(id)}`
    const roll = rng.int(100)
    if (roll < 40) return "action"
    if (roll < 70) return `action == ${uid(rng.pick(ids))}`
    if (roll < 90) return `action in [${rng.subset(ids, 0.5).map(uid).join(", ")}]`
    return `action in ${uid(rng.pick(ids))}`
  }

  policy(): GenPolicy {
    const { rng } = this
    return {
      effect: rng.chance(0.65) ? "permit" : "forbid",
      principal: this.scope("principal"),
      action: this.actionScope(),
      resource: this.scope("resource"),
      conditions: Array.from({ length: rng.int(3) }, () => ({
        kind: rng.chance(0.7) ? ("when" as const) : ("unless" as const),
        body: this.expr(BOOL, 1 + rng.int(3)),
      })),
    }
  }
}

function genCase(seed: number): GenCase {
  const rng = createRng(seed)
  const schema = genSchema(rng)
  const gen = new ExprGen(rng, schema)
  return {
    schema,
    entities: genEntities(rng, schema),
    policies: Array.from({ length: 1 + rng.int(4) }, () => gen.policy()),
    requests: [genRequest(rng, schema), genRequest(rng, schema)],
  }
}

const toInput = (generated: GenCase): CaseInput => ({
  schema: schemaText(generated.schema),
  policies: generated.policies.map(policyText).join("\n"),
  entities: [...generated.entities],
  requests: generated.requests,
})

function replaceAt(node: Node, path: readonly number[], replacement: Node): Node {
  if (!path.length) return replacement
  const [index, ...rest] = path
  return { parts: node.parts.map((part, at) => (at === index ? replaceAt(part as Node, rest, replacement) : part)) }
}

function* nodePaths(node: Node, path: number[] = []): Generator<{ path: number[]; node: Node }> {
  yield { path, node }
  for (const [index, part] of node.parts.entries())
    if (typeof part !== "string") yield* nodePaths(part, [...path, index])
}

const without = <T>(items: readonly T[], index: number) => items.filter((_, at) => at !== index)
const replaced = <T>(items: readonly T[], index: number, item: T) => items.map((old, at) => (at === index ? item : old))

function* smaller(current: GenCase): Generator<GenCase> {
  if (current.requests.length > 1) for (const request of current.requests) yield { ...current, requests: [request] }
  for (const index of current.policies.keys()) yield { ...current, policies: without(current.policies, index) }
  for (const index of current.entities.keys()) yield { ...current, entities: without(current.entities, index) }
  for (const [index, policy] of current.policies.entries()) {
    for (const variable of ["principal", "action", "resource"] as const)
      if (policy[variable] !== variable)
        yield {
          ...current,
          policies: replaced(current.policies, index, { ...policy, [variable]: variable } as GenPolicy),
        }
    for (const [at, condition] of policy.conditions.entries()) {
      yield {
        ...current,
        policies: replaced(current.policies, index, { ...policy, conditions: without(policy.conditions, at) }),
      }
      for (const { path, node } of nodePaths(condition.body))
        for (const child of node.parts)
          if (typeof child !== "string") {
            const body = replaceAt(condition.body, path, child)
            const conditions = replaced(policy.conditions, at, { ...condition, body })
            yield { ...current, policies: replaced(current.policies, index, { ...policy, conditions }) }
          }
    }
  }
}

const differs = (generated: GenCase) => {
  const { differences, refused } = compare(toInput(generated))
  return refused === null && differences.length > 0
}

function shrink(start: GenCase): GenCase {
  let current = start
  let budget = 3000
  for (let progress = true; progress && budget > 0;) {
    progress = false
    for (const candidate of smaller(current)) {
      if (--budget < 0) break
      if (differs(candidate)) {
        current = candidate
        progress = true
        break
      }
    }
  }
  return current
}

function report(seed: number, generated: GenCase): string {
  const input = toInput(generated)
  const { differences, refused } = compare(input)
  return [
    `seed ${seed}`,
    "--- schema",
    input.schema,
    "--- policies",
    input.policies,
    "--- entities",
    stringify(input.entities),
    "--- requests",
    ...input.requests.map(stringify),
    "--- differences",
    ...differences,
    ...(refused ? [refused] : []),
  ].join("\n")
}

const SEED = 2005
const GENERATED = 10_000
const GENERATED_CHUNK = 500
const SHRUNK_PER_CHUNK = 3

for (let start = 0; start < GENERATED; start += GENERATED_CHUNK) {
  test(`generated cases, seeds ${SEED + start}–${SEED + start + GENERATED_CHUNK - 1}`, () => {
    const found: string[] = []
    for (let seed = SEED + start; seed < SEED + start + GENERATED_CHUNK; seed++) {
      const generated = genCase(seed)
      const { differences, refused } = compare(toInput(generated))
      if (refused) found.push(report(seed, generated))
      else if (differences.length)
        found.push(
          found.length < SHRUNK_PER_CHUNK ? report(seed, shrink(generated)) : `seed ${seed}: ${differences.join("; ")}`,
        )
    }
    expect(found).toEqual([])
  }, 120_000)
}
