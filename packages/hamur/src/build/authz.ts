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
import { parseSchema, type ActionDecl, type EntityDecl, type Schema } from "../authz/schema.ts"
import {
  CedarValidationError,
  resolveSchema,
  validatePolicies,
  type CedarType,
  type ResolvedAction,
  type ResolvedEntityType,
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

/** An `addPolicies` call. */
export interface AddedPolicies {
  /** Absolute. */
  dir: string
  /** The adding module as messages name it. */
  module: string
  /** The pairs its code passes to `authorizedWhere`. */
  lists: ReadonlyArray<{ action: string; type: string }>
}

/** A `.cedar` or `.cedarschema` file of `server/policies/` of the app or a layer, or of a module's folder. */
export interface PolicyFile {
  file: string
  /** Below `server/policies/`, `/`-separated: the key an app file shares with the layer's it replaces. */
  path: string
  /** The file as messages name it (`server/policies/docs.cedar`). */
  shown: string
  /** The module whose folder holds it. */
  owner?: AddedPolicies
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
  /** The namespace of the module whose principal a check of it acts as; the app's without one. */
  owner?: string
}

/** What a module adds to the set, beside its files. */
export interface ModuleEntities {
  namespace: string
  module: string
  /** Its `entities.ts`. */
  file: string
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
  /** The modules that added policies, by namespace. */
  modules: ModuleEntities[]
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

const MODULE_ENTITIES = ["entities.ts", "entities.js", "entities.mjs"]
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

/** `server/policies/` of the app and its layers, highest priority first. */
const policyRoots = (options: ResolvedConfig): string[] =>
  sourceDirs(options).map(({ serverDir }) => join(serverDir, "policies"))

/**
 * The policy and schema files of the app, its layers and the folders `added` by modules. A path below `server/policies/` is taken from the
 * highest-priority root that has it, and a policy file there replaces a module's at its path; a module's schema always stays.
 */
export async function scanPolicyFiles(
  options: ResolvedConfig,
  added: readonly AddedPolicies[] = [],
): Promise<PolicyFile[]> {
  const fileAt = (dir: string, path: string): PolicyFile => {
    const file = join(dir, path)
    return { file, path, shown: shownTaskFile(options.rootDir, file) }
  }
  const own = new Map<string, PolicyFile>()
  for (const dir of policyRoots(options))
    for (const path of await walk(dir, "")) if (!own.has(path)) own.set(path, fileAt(dir, path))
  const found = [...own.values()]
  for (const owner of added)
    for (const path of await walk(owner.dir, ""))
      if (SCHEMA_FILE.test(path) || !own.has(path)) found.push({ ...fileAt(owner.dir, path), owner })
  return found.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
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

interface ParsedSchema {
  schema: Schema
  file: PolicyFile
}

const placesOf = (decl: EntityDecl | ActionDecl) =>
  decl.names.map(({ name, loc }) => ({ name, loc: decl.names.length > 1 ? loc : decl.loc }))

function* declaredActions(schemas: readonly Schema[]): Generator<{ type: string; id: string; loc: Loc }> {
  for (const schema of schemas)
    for (const { name, declarations } of [{ name: "", declarations: schema.declarations }, ...schema.namespaces])
      for (const decl of declarations)
        if (decl.kind === "action")
          for (const { name: id, loc } of placesOf(decl)) yield { type: name ? `${name}::Action` : "Action", id, loc }
}

/** Two actions whose names (`actionName`) are one: `Action::"App::view"` and `App::Action::"view"` are different entities. */
function nameClashes(schemas: readonly Schema[]): CedarValidationError[] {
  const named = new Map<string, { uid: string; loc: Loc }>()
  const errors: CedarValidationError[] = []
  for (const { loc, ...action } of declaredActions(schemas)) {
    const uid = uidText(action)
    const first = named.get(actionName(action))
    if (!first) named.set(actionName(action), { uid, loc })
    else if (first.uid !== uid)
      errors.push(
        new CedarValidationError(
          loc,
          `action ${uid} has the name ${JSON.stringify(actionName(action))} of action ${first.uid} (${first.loc.file}:${first.loc.line}:${first.loc.column}); rename one`,
        ),
      )
  }
  return errors
}

const rootOf = (name: string) => name.split("::", 1)[0]!

/** Who declares what: a module every name in its namespace, the app and its layers every other. */
class Owners {
  readonly #byNamespace = new Map<string, AddedPolicies>()
  readonly #namespaces = new Map<AddedPolicies, string>()
  readonly errors: CedarValidationError[] = []

  constructor(schemas: readonly ParsedSchema[], added: readonly AddedPolicies[]) {
    for (const owner of added)
      for (const { schema, file } of schemas) if (file.owner === owner) this.#module(schema, owner)
    for (const { schema, file } of schemas)
      if (!file.owner) for (const { name, loc } of schema.namespaces) this.#outside(rootOf(name), loc)
  }

  #module(schema: Schema, owner: AddedPolicies): void {
    const example = schema.namespaces[0]
      ? rootOf(schema.namespaces[0].name)
      : (this.namespaceOf(owner) ?? pascal(owner))
    const declared = schema.declarations.flatMap((decl) =>
      decl.kind === "type"
        ? [{ what: "common type", name: decl.name, loc: decl.loc }]
        : placesOf(decl).map((place) => ({ what: decl.kind === "entity" ? "entity type" : "action", ...place })),
    )
    for (const { what, name, loc } of declared)
      this.errors.push(
        new CedarValidationError(
          loc,
          `${what} ${JSON.stringify(name)} is declared outside a namespace; a module declares its types and actions in one of its own, such as namespace ${example} { … }`,
        ),
      )
    for (const { name, loc } of schema.namespaces) {
      const root = rootOf(name)
      const own = this.#namespaces.get(owner)
      if (own === root) continue
      if (own !== undefined)
        this.errors.push(
          new CedarValidationError(
            loc,
            `namespace ${JSON.stringify(root)} is the second of ${owner.module}, after ${JSON.stringify(own)}; a module declares one, and others below it`,
          ),
        )
      else if (!this.#outside(root, loc)) {
        this.#namespaces.set(owner, root)
        this.#byNamespace.set(root, owner)
      }
    }
  }

  /** Whether a module has the namespace, compared without case, which is then an error for anyone else. */
  #outside(root: string, loc: Loc): boolean {
    const taken = [...this.#byNamespace].find(([name]) => name.toLowerCase() === root.toLowerCase())
    if (taken)
      this.errors.push(
        new CedarValidationError(
          loc,
          `namespace ${JSON.stringify(taken[0])} belongs to the module ${taken[1].module}; declare this outside it`,
        ),
      )
    return taken !== undefined
  }

  namespaceOf(owner: AddedPolicies): string | undefined {
    return this.#namespaces.get(owner)
  }

  /** The module that declares the entity type or action type `name`, `undefined` for the app's. */
  of(name: string): AddedPolicies | undefined {
    return name.includes("::") ? this.#byNamespace.get(rootOf(name)) : undefined
  }

  /** The namespaces the checks know, with their module. */
  list(): Array<{ namespace: string; owner: AddedPolicies }> {
    return [...this.#byNamespace]
      .map(([namespace, owner]) => ({ namespace, owner }))
      .sort((a, b) => (a.namespace < b.namespace ? -1 : 1))
  }

  /** Whose principal a check of `action` acts as: the declarer of its principal types, else its own. */
  ofCheck(action: ResolvedAction): AddedPolicies | undefined {
    return this.of(action.appliesTo?.principals[0] ?? action.type)
  }
}

/** The error of a module's policy file that an app's file could replace by accident. */
function misnamed({ path, shown, owner }: PolicyFile, owners: Owners): ScanError[] {
  if (!owner || SCHEMA_FILE.test(path)) return []
  const name = owners.namespaceOf(owner)!.toLowerCase()
  if (path === `${name}.cedar` || path.startsWith(`${name}/`)) return []
  return [
    new ScanError(
      "HAMUR_E1491",
      `a policy file of ${owner.module} is ${name}.cedar or a file below ${name}/, after its namespace`,
      { at: shown },
    ),
  ]
}

/** Whether the action scope of a module's policy names no action, or one outside its namespace. */
function reachesOut({ action }: Policy, namespace: string): boolean {
  if (action.kind === "any") return true
  return (action.kind === "eq" ? [action.entity] : action.entities).some(({ type }) => rootOf(type) !== namespace)
}

function exampleAction(schema: ResolvedSchema, owners: Owners, owner: AddedPolicies): string {
  const own = [...schema.actions.values()].filter((action) => owners.of(action.type) === owner)
  const action = own.find(({ appliesTo }) => appliesTo) ?? own[0]
  return action?.uid ?? `${owners.namespaceOf(owner)}::Action::"…"`
}

const ownPrincipal = (schema: ResolvedSchema, owners: Owners) =>
  [
    ...[...schema.actions.values()].flatMap((action) => action.appliesTo?.principals ?? []),
    ...schema.entityTypes.keys(),
  ].find((type) => owners.of(type) === undefined)

/** The module on whose actions alone a policy of the app fails, when its scope names no type and no action. */
function reachedModule(
  policy: Policy,
  error: CedarValidationError,
  schema: ResolvedSchema,
  owners: Owners,
  idOf: (policy: Policy) => string,
): AddedPolicies | undefined {
  if (policy.principal.kind !== "any" || policy.action.kind !== "any" || policy.resource.kind !== "any")
    return undefined
  const failsOn = (owner: AddedPolicies | undefined) => {
    const actions = new Map([...schema.actions].filter(([, action]) => owners.of(action.type) === owner))
    return validatePolicies({ ...schema, actions }, [policy], idOf).some(({ message }) => message === error.message)
  }
  if (failsOn(undefined)) return undefined
  return owners.list().find(({ owner }) => failsOn(owner))?.owner
}

/** `Cms` for `@hamur/cms`: an example for a module without a namespace yet. */
const pascal = ({ module }: AddedPolicies) =>
  module
    .slice(module.lastIndexOf("/") + 1)
    .split(/[^A-Za-z0-9]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("") || "Module"

/** An action whose principal types have two owners: a check acts as one. */
function mixedPrincipals(schemas: readonly Schema[], schema: ResolvedSchema, owners: Owners): CedarValidationError[] {
  const errors: CedarValidationError[] = []
  for (const { loc, ...declared } of declaredActions(schemas)) {
    const byOwner = new Map<string, string[]>()
    for (const type of schema.actions.get(uidText(declared))?.appliesTo?.principals ?? []) {
      const owner = owners.of(type)?.module ?? "the app"
      byOwner.set(owner, [...(byOwner.get(owner) ?? []), JSON.stringify(type)])
    }
    if (byOwner.size < 2) continue
    const listed = [...byOwner]
      .sort(([a], [b]) => (a === "the app" ? -1 : b === "the app" ? 1 : a < b ? -1 : 1))
      .map(([owner, types]) => `${owner} (${types.join(", ")})`)
    errors.push(
      new CedarValidationError(
        loc,
        `action ${JSON.stringify(actionName(declared))} takes principals of ${listed.join(" and of ")}; a check acts as one of them, so declare an action for each`,
      ),
    )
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
  owners?: Owners,
  templates = false,
): Pick<AuthzState, "actions" | "index"> {
  const actions: Record<string, CompiledAction> = {}
  const index: Record<string, number[]> = {}
  for (const action of schema.actions.values()) {
    const name = actionName(action)
    const owner = owners?.ofCheck(action)
    actions[name] = {
      type: action.type,
      id: action.id,
      groups: [...action.ancestors].flatMap((uid) => {
        const group = schema.actions.get(uid)
        return group ? [{ type: group.type, id: group.id }] : []
      }),
      ...(owner ? { owner: owners!.namespaceOf(owner)! } : {}),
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

/** The keys of `export default defineEntities({ … })` and of its `sources`, read from the file's text. */
function readEntities(code: string, shown: string): { keys: string[]; sources: string[] } {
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
  const found = keysOf(object.open, object.close)
  const keys = found.map((key) => key.name)
  const sources = found.find((key) => key.name === "sources")
  if (!sources) return { keys, sources: [] }
  const open = sources.after + /^:?\s*/.exec(masked.slice(sources.after, sources.end))![0].length
  const close = masked[sources.after] === ":" && masked[open] === "{" ? closing(masked, open) : -1
  if (close === -1 || masked.slice(close + 1, sources.end).trim() !== "") throw spread()
  return { keys, sources: keysOf(open, close).map((key) => key.name) }
}

async function readIfThere(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8")
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    if (code === "ENOENT" || code === "ENOTDIR") return undefined
    throw error
  }
}

const needsSource = (type: ResolvedEntityType) =>
  type.attributes.size > 0 || type.ancestors.size > 0 || type.tags !== null

/** Checks the sources of one owner's `entities.ts`: each of its types that needs one, and no one else's. */
function checkEntities(
  { code, shown, owner }: { code: string; shown: string; owner?: AddedPolicies },
  schema: ResolvedSchema,
  owners: Owners,
): void {
  const { keys, sources } = readEntities(code, shown)
  const types = [...schema.entityTypes.values()].filter((type) => owners.of(type.name) === owner)
  const errors: ScanError[] = []
  if (owner && keys.includes("links"))
    errors.push(new ScanError("HAMUR_E1491", "links belong to the app's server/policies/entities.ts", { at: shown }))
  for (const type of sources) {
    if (types.some(({ name }) => name === type)) continue
    const other = owners.of(type)
    if (other !== owner) {
      const text = owner
        ? `${sourceOf(type)} is not a type of its namespace ${JSON.stringify(owners.namespaceOf(owner))}`
        : `${sourceOf(type)} is the source of ${other!.module}, which declares the type; remove it`
      errors.push(new ScanError("HAMUR_E1491", text, { at: shown }))
      continue
    }
    const hint = suggest(
      type,
      types.map(({ name }) => name),
    )
    errors.push(
      new ScanError(
        "HAMUR_E1261",
        diagnostic("HAMUR_E1261", {
          source: sourceOf(type),
          hint: hint ? ` (did you mean ${JSON.stringify(hint)}?)` : "",
        }),
        { at: shown },
      ),
    )
  }
  failWith(errors)
  failWith(
    types
      .filter((type) => needsSource(type) && !sources.includes(type.name))
      .map(
        ({ name }) =>
          new ScanError(
            "HAMUR_E1262",
            diagnostic("HAMUR_E1262", { shown, type: JSON.stringify(name), source: sourceOf(name) }),
          ),
      ),
  )
}

/** Finds and checks the `entities.ts` of the app, where an app's file replaces a layer's, and that of each module. */
async function findEntities(
  options: ResolvedConfig,
  schema: ResolvedSchema,
  owners: Owners,
  hasOwnPolicies: boolean,
): Promise<Pick<AuthzState, "entities" | "modules">> {
  let entities: string | undefined
  for (const dir of policyRoots(options)) {
    const file = join(dir, "entities.ts")
    const code = await readIfThere(file)
    if (code === undefined) continue
    checkEntities({ code, shown: shownTaskFile(options.rootDir, file) }, schema, owners)
    entities = file
    break
  }
  const isOwn = (type: string) => owners.of(type) === undefined
  if (
    entities === undefined &&
    hasOwnPolicies &&
    ([...schema.entityTypes.values()].some((type) => isOwn(type.name) && needsSource(type)) ||
      [...schema.actions.values()].some((action) => action.appliesTo?.principals.some(isOwn)))
  )
    throw new ScanError("HAMUR_E1263", diagnostic("HAMUR_E1263", {}))

  const modules: ModuleEntities[] = []
  for (const { namespace, owner } of owners.list()) {
    let found: ModuleEntities | undefined
    for (const name of MODULE_ENTITIES) {
      const file = join(owner.dir, name)
      const code = await readIfThere(file)
      if (code === undefined) continue
      checkEntities({ code, shown: shownTaskFile(options.rootDir, file), owner }, schema, owners)
      found = { namespace, module: owner.module, file }
      break
    }
    if (!found)
      throw new PolicyError(
        "HAMUR_E1263",
        `${shownTaskFile(options.rootDir, owner.dir)} of ${owner.module} has no entities.ts; write it with defineEntities({ principal, sources })`,
      )
    modules.push(found)
  }
  return { ...(entities === undefined ? {} : { entities }), modules }
}

/** The policies, templates included, that can apply to `action` on `type` and have no SQL form. */
function* notInSql(
  index: AuthzState["index"],
  state: AuthzState,
  action: string,
  type: ResolvedEntityType,
): Generator<{ entry: CompiledPolicy; use: string }> {
  const applied = [...state.schema.actions.values()]
    .filter((declared) => actionName(declared) === action)
    .flatMap(({ appliesTo }) => appliesTo?.principals ?? [])
    .flatMap((principal) => index[`${action}|${principal}|${type.name}`] ?? [])
  for (const at of [...new Set(applied)].sort((a, b) => a - b)) {
    const entry = state.policies[at]!
    const use = withoutSqlForm(entry.policy, type)
    if (use !== undefined) yield { entry, use }
  }
}

/** The pairs of `lists`, which a module's code passes to `authorizedWhere`. */
function checkLists(added: readonly AddedPolicies[], state: AuthzState): void {
  const { index } = compile(state.schema, state.policies, undefined, true)
  const files = new Map(state.files.map((file) => [file.shown, file.file]))
  const errors: PolicyError[] = []
  for (const { module, lists } of added)
    for (const { action, type } of lists) {
      const resource = state.schema.entityTypes.get(type)
      if (!resource) continue
      for (const { entry, use } of notInSql(index, state, action, resource)) {
        const { file, line, column } = entry.policy.loc
        errors.push(
          new PolicyError(
            "HAMUR_E1264",
            `Cedar policy ${JSON.stringify(entry.id)} (${entry.source}) uses ${use}, which has no SQL form; ${module} lists ${JSON.stringify(type)} for ${JSON.stringify(action)} in SQL, so compare one attribute at a time with ==, !=, in, has or like, or a list of values with contains`,
            { file: files.get(file) ?? file, shown: file, line, column },
          ),
        )
      }
    }
  failWith(errors)
}

/** An `authorizedWhere` call with a literal action and resource type, whose policies must all have an SQL form. */
async function checkListCalls(options: ResolvedConfig, state: AuthzState): Promise<void> {
  const errors: ScanError[] = []
  const { index } = compile(state.schema, state.policies, undefined, true)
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
        for (const { entry, use } of notInSql(index, state, action, resource)) {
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
  added: readonly AddedPolicies[] = [],
): Promise<AuthzState | undefined> {
  const files = await scanPolicyFiles(options, added)
  if (!files.length && !added.length) return undefined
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

  const parsedSchemas: ParsedSchema[] = []
  const parsed: Array<{ policy: Policy; file: PolicyFile }> = []
  const syntax: PolicyError[] = []
  for (const file of files) {
    const text = await readFile(file.file, "utf8")
    try {
      if (SCHEMA_FILE.test(file.path)) parsedSchemas.push({ schema: parseSchema(text, file.shown), file })
      else for (const policy of parsePolicies(text, file.shown)) parsed.push({ policy, file })
    } catch (error) {
      if (!(error instanceof CedarSyntaxError)) throw error
      syntax.push(placed("HAMUR_E1255", error))
    }
  }
  failWith(syntax)

  const schemas = parsedSchemas.map(({ schema }) => schema)
  const owners = new Owners(parsedSchemas, added)
  failWith(owners.errors.map((error) => placed("HAMUR_E1256", error)))
  failWith(
    added
      .filter((owner) => owners.namespaceOf(owner) === undefined)
      .map(
        ({ dir, module }) =>
          new PolicyError(
            "HAMUR_E1258",
            `${shownTaskFile(options.rootDir, dir)} of ${module} has no .cedarschema file; a module declares the types and actions of its policies in one`,
          ),
      ),
  )
  if (parsed.length && !schemas.length) throw new PolicyError("HAMUR_E1258", diagnostic("HAMUR_E1258", {}))
  failWith(files.flatMap((file) => misnamed(file, owners)))

  const resolved = resolveSchema(schemas, new Set(owners.list().map(({ namespace }) => namespace)))
  failWith([...resolved.errors, ...nameClashes(schemas)].map((error) => placed("HAMUR_E1256", error)))
  failWith(mixedPrincipals(schemas, resolved.schema, owners).map((error) => placed("HAMUR_E1256", error)))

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
  const idOf = (policy: Policy) => ids.get(policy)!
  failWith(
    parsed.flatMap(({ policy, file }) =>
      file.owner && reachesOut(policy, owners.namespaceOf(file.owner)!)
        ? [
            placed(
              "HAMUR_E1257",
              new CedarValidationError(
                policy.action.loc,
                `a policy of a module names actions of its own namespace in its scope, such as action == ${exampleAction(resolved.schema, owners, file.owner)}`,
                idOf(policy),
              ),
            ),
          ]
        : [],
    ),
  )
  failWith(
    parsed.flatMap(({ policy, file }) =>
      validatePolicies(resolved.schema, [policy], idOf).map((error) => {
        const module = file.owner ? undefined : reachedModule(policy, error, resolved.schema, owners, idOf)
        if (!module) return placed("HAMUR_E1257", error)
        const type = ownPrincipal(resolved.schema, owners)
        const { file: shown, line, column, reason, policy: id } = error
        return placed(
          "HAMUR_E1257",
          new CedarValidationError(
            { file: shown, line, column },
            `${reason}; its scope names no type, so it applies to the actions of ${module.module} too: name the types it is for${type ? `, such as principal is ${type}` : ""}`,
            id,
          ),
        )
      }),
    ),
  )

  const entities = await findEntities(
    options,
    resolved.schema,
    owners,
    parsed.some(({ file }) => !file.owner),
  )
  const state: AuthzState = {
    files,
    schema: resolved.schema,
    policies,
    ...compile(resolved.schema, policies, owners),
    ...entities,
  }
  checkLists(added, state)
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

/** The lines of a server entry that hand the checks the `entities.ts` of the app and the modules, which load at the first check. */
export function authzEntry(hamur: HamurContext): string[] {
  const { entities, modules = [] } = hamur.authz ?? {}
  if (entities === undefined && !modules.length) return []
  const load = (file: string) => `() => import(${JSON.stringify(file)})`
  const keys = [
    ...(entities === undefined ? [] : [`entities: ${load(entities)}`]),
    ...(modules.length
      ? [
          `modules: { ${modules.map(({ namespace, file }) => `${JSON.stringify(namespace)}: ${load(file)}`).join(", ")} }`,
        ]
      : []),
    `policies: ${load(AUTHZ_POLICIES_MODULE)}`,
    `engine: ${load(ENGINE)}`,
    `where: ${load(WHERE)}`,
  ]
  return [`import { setAuthz } from ${JSON.stringify(DEFINE_ENTITIES)};`, `setAuthz({ ${keys.join(", ")} });`]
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
