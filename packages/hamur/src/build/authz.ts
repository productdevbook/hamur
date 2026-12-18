import { readdir, readFile, realpath, stat } from "node:fs/promises"
import { join } from "node:path"
import {
  CedarSyntaxError,
  parsePolicies,
  type EntityUid,
  type HeadScope,
  type Loc,
  type Policy,
} from "../authz/parse.ts"
import { withoutSqlForm } from "../authz/residual.ts"
import { parseSchema, type Schema } from "../authz/schema.ts"
import {
  CedarValidationError,
  resolveSchema,
  validatePolicies,
  type CedarType,
  type ResolvedAction,
  type ResolvedSchema,
} from "../authz/validate.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { suggest } from "../shared/suggest.ts"
import { defaultCall, memberKey } from "../scan/default-call.ts"
import { stringLiteral } from "../scan/events.ts"
import { ScanError } from "../scan/pages.ts"
import { files as serverFiles, shownTaskFile } from "../scan/tasks.ts"
import { DiagnosticError, diagnostic, type DiagnosticCode } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "./context.ts"
import { sourceDirs } from "./layers.ts"
import { closing, findCalls, jsxOf, mask, members } from "./source-scan.ts"

/** The server-only module of the compiled policy set. */
export const AUTHZ_POLICIES_MODULE = "#hamur/authz/policies"
const DEFINE_ENTITIES = join(import.meta.dir, "../server/authz/define.ts")
const ENGINE = join(import.meta.dir, "../server/authz/check.ts")
const WHERE = join(import.meta.dir, "../server/authz/where.ts")

/** A `.cedar` or `.cedarschema` file of `server/policies/` of the app or a layer, or of a module's folder. */
export interface PolicyFile {
  file: string
  /** Below `server/policies/`, `/`-separated: the key an app file shares with the layer's it replaces. */
  path: string
  /** The file as messages name it (`server/policies/docs.cedar`). */
  shown: string
}

export interface CompiledPolicy {
  id: string
  /** `<path below server/policies>:<line>`, as logs name the policy. */
  source: string
  policy: Policy
}

export interface CompiledAction {
  type: string
  id: string
  /** Every action group the action is in, transitively. */
  groups: Array<{ type: string; id: string }>
}

export interface AuthzState {
  files: PolicyFile[]
  schema: ResolvedSchema
  policies: CompiledPolicy[]
  /** By action name (`view`, `App::view`). */
  actions: Record<string, CompiledAction>
  /** `<action>|<principal type>|<resource type>` to the indexes in `policies` whose scopes can match; templates are left out. */
  index: Record<string, number[]>
  /** `server/policies/entities.ts` of the highest-priority root that has one. */
  entities?: string
}

/** A build error of the authorization file; `file`, `line` and `column` place it for the dev overlay, and the message lists the other errors found with it. */
export class PolicyError extends DiagnosticError {
  readonly file?: string
  readonly line?: number
  readonly column?: number

  constructor(
    code: DiagnosticCode,
    text: string,
    place?: { file: string; shown: string; line: number; column: number },
  ) {
    super(code, text, place ? { at: `${place.shown}:${place.line}:${place.column}` } : undefined)
    if (place) {
      this.file = place.file
      this.line = place.line
      this.column = place.column
    }
  }
}

const SCHEMA_FILE = /\.cedarschema$/
const POLICY_FILE = /\.cedar(?:schema)?$/
const TEST_FILE = /\.test\./

/** Follows symbolic links, files and folders alike; a folder that links back into its own path is read once. */
async function walk(dir: string, prefix: string, open: ReadonlySet<string> = new Set()): Promise<string[]> {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT" || (error as NodeJS.ErrnoException).code === "ENOTDIR")
      return []
    throw error
  }
  const real = await realpath(dir)
  if (open.has(real)) return []
  const inside = new Set([...open, real])
  const found: string[] = []
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (entry.name.startsWith("_") || entry.name.startsWith(".")) continue
    const path = `${prefix}${entry.name}`
    const target = entry.isSymbolicLink() ? await stat(join(dir, entry.name)) : entry
    if (target.isDirectory()) found.push(...(await walk(join(dir, entry.name), `${path}/`, inside)))
    else if (target.isFile() && POLICY_FILE.test(entry.name) && !TEST_FILE.test(entry.name)) found.push(path)
  }
  return found
}

/** `server/policies/` of the app and its layers, highest priority first, then the folders modules added with `addPolicies`. */
const policyRoots = (options: ResolvedConfig, added: readonly string[]): string[] => [
  ...sourceDirs(options).map(({ serverDir }) => join(serverDir, "policies")),
  ...added,
]

/** The policy and schema files of the app, its layers and the folders `added` by modules; a path below the folder is taken from the highest-priority root that has it. */
export async function scanPolicyFiles(options: ResolvedConfig, added: readonly string[] = []): Promise<PolicyFile[]> {
  const byPath = new Map<string, PolicyFile>()
  for (const dir of policyRoots(options, added)) {
    for (const path of await walk(dir, "")) {
      if (byPath.has(path)) continue
      const file = join(dir, path)
      byPath.set(path, { file, path, shown: shownTaskFile(options.rootDir, file) })
    }
  }
  return [...byPath.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

function failWith(errors: DiagnosticError[]): void {
  const [first, ...rest] = errors
  if (!first) return
  if (rest.length) first.message = [first.message, ...rest.map((error) => error.message)].join("\n")
  throw first
}

const uidText = (uid: { type: string; id: string }) => `${uid.type}::${JSON.stringify(uid.id)}`

/** The name typegen and the index give an action: its id, after its namespace when it has one. */
export function actionName(action: { type: string; id: string }): string {
  return action.type === "Action" ? action.id : `${action.type.slice(0, -"::Action".length)}::${action.id}`
}

/** Two actions whose names (`actionName`) are one: `Action::"App::view"` and `App::Action::"view"` are different entities. */
function nameClashes(schemas: readonly Schema[]): CedarValidationError[] {
  const named = new Map<string, { uid: string; loc: Loc }>()
  const errors: CedarValidationError[] = []
  for (const schema of schemas) {
    const groups = [
      { namespace: "", declarations: schema.declarations },
      ...schema.namespaces.map(({ name, declarations }) => ({ namespace: name, declarations })),
    ]
    for (const { namespace, declarations } of groups)
      for (const decl of declarations) {
        if (decl.kind !== "action") continue
        for (const { name, loc } of decl.names) {
          const action = { type: namespace ? `${namespace}::Action` : "Action", id: name }
          const uid = uidText(action)
          const at = decl.names.length > 1 ? loc : decl.loc
          const first = named.get(actionName(action))
          if (!first) named.set(actionName(action), { uid, loc: at })
          else if (first.uid !== uid)
            errors.push(
              new CedarValidationError(
                at,
                `action ${uid} has the name ${JSON.stringify(actionName(action))} of action ${first.uid} (${first.loc.file}:${first.loc.line}:${first.loc.column}); rename one`,
              ),
            )
        }
      }
  }
  return errors
}

function inType(target: EntityUid | { kind: "slot" }, type: string, schema: ResolvedSchema): boolean {
  if (target.kind === "slot") return true
  return target.type === type || (schema.entityTypes.get(type)?.ancestors.has(target.type) ?? false)
}

function headMatches(scope: HeadScope, type: string, schema: ResolvedSchema): boolean {
  switch (scope.kind) {
    case "any":
      return true
    case "eq":
      return scope.entity.kind === "slot" || scope.entity.type === type
    case "in":
      return inType(scope.entity, type, schema)
    case "is":
      return scope.type === type && (scope.in === null || inType(scope.in, type, schema))
  }
}

function actionMatches(policy: Policy, action: ResolvedAction): boolean {
  const scope = policy.action
  if (scope.kind === "any") return true
  if (scope.kind === "eq") return uidText(scope.entity) === action.uid
  return scope.entities.some((entity) => uidText(entity) === action.uid || action.ancestors.has(uidText(entity)))
}

function compile(
  schema: ResolvedSchema,
  policies: CompiledPolicy[],
  templates = false,
): Pick<AuthzState, "actions" | "index"> {
  const actions: Record<string, CompiledAction> = {}
  const index: Record<string, number[]> = {}
  for (const action of schema.actions.values()) {
    const name = actionName(action)
    actions[name] = {
      type: action.type,
      id: action.id,
      groups: [...action.ancestors].flatMap((uid) => {
        const group = schema.actions.get(uid)
        return group ? [{ type: group.type, id: group.id }] : []
      }),
    }
    for (const principal of action.appliesTo?.principals ?? [])
      for (const resource of action.appliesTo?.resources ?? [])
        index[`${name}|${principal}|${resource}`] = policies.flatMap(({ policy }, at) =>
          (templates || !policy.template) &&
          actionMatches(policy, action) &&
          headMatches(policy.principal, principal, schema) &&
          headMatches(policy.resource, resource, schema)
            ? [at]
            : [],
        )
  }
  return { actions, index }
}

const isIdentifier = (name: string) => /^[A-Za-z_$][\w$]*$/.test(name)
const sourceOf = (type: string) => (isIdentifier(type) ? `sources.${type}` : `sources[${JSON.stringify(type)}]`)

/** The keys of `sources` of `export default defineEntities({ … })`, read from the file's text. */
export function readEntitySources(code: string, shown: string): string[] {
  const object = defaultCall(code, "defineEntities", jsxOf(shown))
  if (!object) throw new ScanError("HAMUR_E1260", diagnostic("HAMUR_E1260", { file: shown }))
  const { masked } = object
  const spread = () => new ScanError("HAMUR_E1260", diagnostic("HAMUR_E1260", { file: shown }), { at: shown })
  const keysOf = (open: number, close: number) =>
    members(masked, open, close).map((part) => {
      const key = memberKey(code, masked, part)
      if (!key) throw spread()
      return { ...key, end: part.end }
    })
  const sources = keysOf(object.open, object.close).find((key) => key.name === "sources")
  if (!sources) return []
  const open = sources.after + /^:?\s*/.exec(masked.slice(sources.after, sources.end))![0].length
  const close = masked[sources.after] === ":" && masked[open] === "{" ? closing(masked, open) : -1
  if (close === -1 || masked.slice(close + 1, sources.end).trim() !== "") throw spread()
  return keysOf(open, close).map((key) => key.name)
}

/** Finds and checks `entities.ts`; an app's file replaces a layer's, and either replaces a module's. */
async function findEntities(
  options: ResolvedConfig,
  added: readonly string[],
  schema: ResolvedSchema,
  hasPolicies: boolean,
): Promise<string | undefined> {
  for (const dir of policyRoots(options, added)) {
    const file = join(dir, "entities.ts")
    let code: string
    try {
      code = await readFile(file, "utf8")
    } catch (error) {
      const { code: reason } = error as NodeJS.ErrnoException
      if (reason === "ENOENT" || reason === "ENOTDIR") continue
      throw error
    }
    const shown = shownTaskFile(options.rootDir, file)
    const sources = readEntitySources(code, shown)
    const unknown = sources
      .filter((type) => !schema.entityTypes.has(type))
      .map((type) => {
        const hint = suggest(type, [...schema.entityTypes.keys()])
        return new ScanError(
          "HAMUR_E1261",
          diagnostic("HAMUR_E1261", {
            source: sourceOf(type),
            hint: hint ? ` (did you mean ${JSON.stringify(hint)}?)` : "",
          }),
          { at: shown },
        )
      })
    failWith(unknown)
    failWith(
      [...schema.entityTypes.values()]
        .filter((type) => (type.attributes.size || type.ancestors.size || type.tags) && !sources.includes(type.name))
        .map(
          ({ name }) =>
            new ScanError(
              "HAMUR_E1262",
              diagnostic("HAMUR_E1262", { shown, type: JSON.stringify(name), source: sourceOf(name) }),
            ),
        ),
    )
    return file
  }
  if (hasPolicies) throw new ScanError("HAMUR_E1263", diagnostic("HAMUR_E1263", {}))
  return undefined
}

/** An `authorizedWhere` call with a literal action and resource type, whose policies must all have an SQL form. */
async function checkListCalls(options: ResolvedConfig, state: AuthzState): Promise<void> {
  const errors: ScanError[] = []
  const { index } = compile(state.schema, state.policies, true)
  for (const { serverDir } of sourceDirs(options))
    for (const { file } of await serverFiles(serverDir, [])) {
      const code = await readFile(file, "utf8")
      if (!code.includes("authorizedWhere")) continue
      const masked = mask(code, { jsx: jsxOf(file) })
      for (const call of findCalls(masked, ["authorizedWhere"])) {
        const [, action, type] = members(masked, call.open, call.close).map(({ start, end }) =>
          stringLiteral(code, masked, start, end),
        )
        const resource = type === undefined ? undefined : state.schema.entityTypes.get(type)
        if (action === undefined || !resource) continue
        const applied = Object.entries(index).flatMap(([key, at]) =>
          key.startsWith(`${action}|`) && key.endsWith(`|${resource.name}`) ? at : [],
        )
        for (const at of [...new Set(applied)].sort((a, b) => a - b)) {
          const entry = state.policies[at]!
          const use = withoutSqlForm(entry.policy, resource)
          if (use === undefined) continue
          const line = code.slice(0, call.start).split("\n").length
          errors.push(
            new ScanError(
              "HAMUR_E1264",
              diagnostic("HAMUR_E1264", {
                action: JSON.stringify(action),
                type: JSON.stringify(resource.name),
                id: JSON.stringify(entry.id),
                source: entry.source,
                use,
              }),
              {
                at: `${shownTaskFile(options.rootDir, file)}:${line}`,
              },
            ),
          )
          break
        }
      }
    }
  failWith(errors)
}

/**
 * Reads, parses, validates and compiles `server/policies/` of the app and its layers and the folders `added` by modules;
 * `undefined` when none has a policy or schema file. Each stage throws its errors as one `PolicyError` before the next runs.
 */
export async function compileAuthz(
  options: ResolvedConfig,
  added: readonly string[] = [],
): Promise<AuthzState | undefined> {
  const files = await scanPolicyFiles(options, added)
  if (!files.length) return undefined
  const byShown = new Map(files.map((file) => [file.shown, file]))
  const placed = (code: DiagnosticCode, error: CedarSyntaxError | CedarValidationError) => {
    const at = `${error.file}:${error.line}:${error.column}: `
    return new PolicyError(code, error.message.slice(at.length), {
      file: byShown.get(error.file)?.file ?? error.file,
      shown: error.file,
      line: error.line,
      column: error.column,
    })
  }

  const schemas: Schema[] = []
  const parsed: Array<{ policy: Policy; file: PolicyFile }> = []
  const syntax: PolicyError[] = []
  for (const file of files) {
    const text = await readFile(file.file, "utf8")
    try {
      if (SCHEMA_FILE.test(file.path)) schemas.push(parseSchema(text, file.shown))
      else for (const policy of parsePolicies(text, file.shown)) parsed.push({ policy, file })
    } catch (error) {
      if (!(error instanceof CedarSyntaxError)) throw error
      syntax.push(placed("HAMUR_E1255", error))
    }
  }
  failWith(syntax)

  if (parsed.length && !schemas.length) throw new PolicyError("HAMUR_E1258", diagnostic("HAMUR_E1258", {}))

  const resolved = resolveSchema(schemas)
  failWith([...resolved.errors, ...nameClashes(schemas)].map((error) => placed("HAMUR_E1256", error)))

  const policies: CompiledPolicy[] = parsed.map(({ policy, file }) => ({
    id: policy.annotations.find((annotation) => annotation.key === "id")?.value ?? `${file.path}:${policy.loc.line}`,
    source: `${file.path}:${policy.loc.line}`,
    policy,
  }))
  const seen = new Map<string, Policy>()
  const twice: PolicyError[] = []
  for (const { id, policy } of policies) {
    const first = seen.get(id)
    if (!first) {
      seen.set(id, policy)
      continue
    }
    twice.push(
      new PolicyError(
        "HAMUR_E1259",
        diagnostic("HAMUR_E1259", {
          id: JSON.stringify(id),
          first: `${first.loc.file}:${first.loc.line}`,
          second: `${policy.loc.file}:${policy.loc.line}`,
        }),
      ),
    )
  }
  failWith(twice)

  const ids = new Map(policies.map(({ id, policy }) => [policy, id]))
  failWith(
    validatePolicies(
      resolved.schema,
      parsed.map(({ policy }) => policy),
      (policy) => ids.get(policy)!,
    ).map((error) => placed("HAMUR_E1257", error)),
  )

  const entities = await findEntities(options, added, resolved.schema, policies.length > 0)
  const state: AuthzState = {
    files,
    schema: resolved.schema,
    policies,
    ...compile(resolved.schema, policies),
    ...(entities !== undefined ? { entities } : {}),
  }
  await checkListCalls(options, state)
  return state
}

/** Plain data as a JavaScript expression; a Long of a policy tree is a `bigint`. */
export function literal(value: unknown): string {
  if (typeof value === "bigint") return `${value}n`
  if (Array.isArray(value)) return `[${value.map(literal).join(",")}]`
  if (value instanceof Map) return `new Map(${literal([...value])})`
  if (value instanceof Set) return `new Set(${literal([...value])})`
  if (value !== null && typeof value === "object")
    return `{${Object.entries(value)
      .map(([key, entry]) => `${JSON.stringify(key)}:${literal(entry)}`)
      .join(",")}}`
  return JSON.stringify(value) ?? "undefined"
}

const FREEZE =
  'const freeze = (value) => { if (value !== null && typeof value === "object" && !Object.isFrozen(value)) { Object.freeze(value); for (const entry of Object.values(value)) freeze(entry); } return value; };'

/** `#hamur/authz/policies`: the compiled set, frozen, or `null` for an app without `server/policies/`; the client build never gets it. */
export function authzModule(hamur: HamurContext, target: "client" | "server"): string {
  const state = hamur.authz
  if (target === "client" || !state) return "export default null;\n"
  const { policies, actions, index, schema } = state
  const contexts = Object.fromEntries(
    [...schema.actions.values()].flatMap((action) =>
      action.appliesTo ? [[actionName(action), action.appliesTo.context]] : [],
    ),
  )
  return [
    FREEZE,
    `export default freeze({ policies: ${literal(policies)}, actions: ${literal(actions)}, index: ${literal(index)}, contexts: ${literal(contexts)}, entityTypes: ${literal(schema.entityTypes)} });`,
    "",
  ].join("\n")
}

/** The lines of a server entry that hand `getPrincipal` and the checks the app's modules, which load at the first check. */
export function authzEntry(hamur: HamurContext): string[] {
  const file = hamur.authz?.entities
  if (file === undefined) return []
  return [
    `import { setAuthz } from ${JSON.stringify(DEFINE_ENTITIES)};`,
    `setAuthz({ entities: () => import(${JSON.stringify(file)}), policies: () => import(${JSON.stringify(AUTHZ_POLICIES_MODULE)}), engine: () => import(${JSON.stringify(ENGINE)}), where: () => import(${JSON.stringify(WHERE)}) });`,
  ]
}

const key = (name: string) => (isIdentifier(name) ? name : JSON.stringify(name))
const EXTENSION_FN: Record<string, string> = {
  decimal: "decimal",
  ipaddr: "ip",
  datetime: "datetime",
  duration: "duration",
}

/** The TypeScript of a Cedar type. */
function tsType(type: CedarType): string {
  switch (type.kind) {
    case "bool":
      return "boolean"
    case "long":
      return "number | bigint"
    case "string":
      return "string"
    case "set": {
      const element = tsType(type.element)
      return `readonly ${element.includes("|") ? `(${element})` : element}[]`
    }
    case "record":
      return type.attributes.size
        ? `{ ${[...type.attributes].map(([name, attribute]) => `${key(name)}${attribute.required ? "" : "?"}: ${tsType(attribute.type)}`).join("; ")} }`
        : "{}"
    case "entity":
      return `import("hamur/server").EntityRef<${JSON.stringify(type.name)}>`
    case "extension": {
      const escape = `{ __extn: { fn: ${JSON.stringify(EXTENSION_FN[type.name])}; arg: string } }`
      return type.name === "datetime" ? `Date | ${escape}` : escape
    }
  }
}

const names = (list: readonly string[]) =>
  list.length ? list.map((name) => JSON.stringify(name)).join(" | ") : "never"

/** `.hamur/types/authz.d.ts`: the global `HamurAuthz`, a script as `HamurFunctions` is. */
export function authzDts(hamur: HamurContext): string {
  const { schema } = hamur.authz!
  const entities = [...schema.entityTypes.values()].map(
    (entity) =>
      `    ${JSON.stringify(entity.name)}: { attrs: ${tsType({ kind: "record", attributes: entity.attributes })}; tags: ${entity.tags ? tsType(entity.tags) : "never"} };`,
  )
  const actions = [...schema.actions.values()].map(
    (action) =>
      `    ${JSON.stringify(actionName(action))}: { principal: ${names(action.appliesTo?.principals ?? [])}; resource: ${names(action.appliesTo?.resources ?? [])}; context: ${action.appliesTo ? tsType(action.appliesTo.context) : "{}"} };`,
  )
  return [
    "interface HamurAuthz {",
    `  entities: {${entities.length ? `\n${entities.join("\n")}\n  ` : ""}};`,
    `  actions: {${actions.length ? `\n${actions.join("\n")}\n  ` : ""}};`,
    "}",
    "",
  ].join("\n")
}
