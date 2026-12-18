import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2296, HAMUR_E2297, HAMUR_E2299 } from "../../shared/diagnostics/texts/server.ts"
import type { Policy } from "../../authz/parse.ts"
import type { CedarType, ResolvedEntityType } from "../../authz/validate.ts"
import type { EntityRef, EntityTypeName } from "../../shared/authz.ts"
import { requestStore, withinAuthz } from "../context.ts"
import type { HamurEvent } from "../event.ts"
import { memoized } from "../memo.ts"

type EntityPart<T, K extends "attrs" | "tags", Empty> = HamurAuthz extends { entities: infer E }
  ? T extends keyof E
    ? E[T] extends { [P in K]: infer V }
      ? V
      : never
    : never
  : Empty

/** An entity as a source returns it; its type is the source's. */
export interface EntityData<T extends EntityTypeName = EntityTypeName> {
  id: string
  attrs: EntityPart<T, "attrs", Record<string, unknown>>
  parents?: readonly EntityRef[]
  tags?: Record<string, EntityPart<T, "tags", unknown>>
}

/** Turns ids of one entity type into entities; an id it does not return does not exist. */
export type EntitySource<T extends EntityTypeName = EntityTypeName> = (
  ids: readonly string[],
  ctx: { event: HamurEvent },
) => Iterable<EntityData<T>> | Promise<Iterable<EntityData<T>>>

export interface TemplateLink {
  /** The template's id. */
  template: string
  principal?: EntityRef
  resource?: EntityRef
}

/** The template links of one check; without `resource`, those of a list of `resourceType`. */
export type LinkSource = (request: {
  principal: EntityRef
  resource?: EntityRef
  resourceType: string
  event: HamurEvent
}) => Promise<Iterable<TemplateLink>>

/** The default export of `server/policies/entities.ts`. */
export interface EntitiesDefinition {
  principal(event: HamurEvent): EntityRef | null | Promise<EntityRef | null>
  sources: { [T in EntityTypeName]?: EntitySource<T> }
  links?: LinkSource
}

const KEYS = ["principal", "sources", "links"]

/** Who a request acts as, and where the facts of the policies come from; the build reads the keys of `sources`. */
export function defineEntities(definition: EntitiesDefinition): EntitiesDefinition {
  for (const key of Object.keys(definition))
    if (!KEYS.includes(key))
      throw new DiagnosticError(
        "HAMUR_E2295",
        `defineEntities has no ${JSON.stringify(key)}; it takes ${KEYS.join(", ")}`,
      )
  if (typeof definition.principal !== "function")
    throw new DiagnosticError("HAMUR_E2295", "principal must be a function")
  if (definition.links !== undefined && typeof definition.links !== "function")
    throw new DiagnosticError("HAMUR_E2295", "links must be a function")
  for (const [type, source] of Object.entries(definition.sources))
    if (source !== undefined && typeof source !== "function")
      throw new DiagnosticError("HAMUR_E2295", `the entity source ${JSON.stringify(type)} must be a function`)
  return definition
}

/** What `#hamur/authz/policies` holds. */
export interface AuthzSet {
  readonly policies: ReadonlyArray<{ id: string; source: string; policy: Policy }>
  /** `<action>|<principal type>|<resource type>` to the indexes in `policies`; a combination outside `appliesTo` has no key. */
  readonly index: Readonly<Record<string, readonly number[]>>
  readonly contexts: Readonly<Record<string, Extract<CedarType, { kind: "record" }>>>
  readonly entityTypes: ReadonlyMap<string, ResolvedEntityType>
  /** `owner` is the namespace of the module whose principal a check of the action acts as; the app's without one. */
  readonly actions: Readonly<
    Record<string, { type: string; id: string; groups: readonly EntityRef[]; owner?: string | undefined }>
  >
}

type LoadEntities = () => Promise<{ default: EntitiesDefinition }>

export interface AuthzModules {
  /** `server/policies/entities.ts`; absent in an app whose only policies are a module's. */
  entities?: LoadEntities
  /** The `entities.ts` of each module that added policies, by its namespace. */
  modules?: Readonly<Record<string, LoadEntities>>
  policies(): Promise<{ default: AuthzSet }>
  /** Only `check.ts` and `where.ts` import the engine, so an app without policies bundles none. */
  engine(): Promise<typeof import("./check.ts")>
  where?(): Promise<typeof import("./where.ts")>
}

let modules: AuthzModules | undefined

/** Called by the server entry of an app with policies, its own or a module's; the modules load at the first check. */
export function setAuthz(next: AuthzModules | undefined): void {
  modules = next
}

export const hasAuthz = (): boolean => modules !== undefined

/** Whether the app's compiled policy set declares `action`; `false` for an app without policies. */
export async function declaresAction(action: string): Promise<boolean> {
  if (!modules) return false
  const { default: set } = await modules.policies()
  return Object.hasOwn(set.actions, action)
}

export function authzModules(): AuthzModules {
  if (!modules) throw new DiagnosticError(HAMUR_E2296, {})
  return modules
}

/** The owner of the app's types and actions, beside the namespaces of modules. */
const APP = ""

/** The `entities.ts` of `owner`, a module's namespace or `APP`. */
function loadDefinition(owner: string): Promise<{ default: EntitiesDefinition }> {
  const { entities, modules } = authzModules()
  const load = owner === APP ? entities : modules?.[owner]
  if (!load) throw new DiagnosticError(HAMUR_E2296, {})
  return load()
}

/** Every `entities.ts`, the app's first. */
export async function entityDefinitions(): Promise<EntitiesDefinition[]> {
  const { entities, modules = {} } = authzModules()
  const loaded = await Promise.all([...(entities ? [entities] : []), ...Object.values(modules)].map((load) => load()))
  return loaded.map(({ default: definition }) => definition)
}

/** `links` of the app's `entities.ts`, which run for a module's actions too. */
export async function linkSource(): Promise<LinkSource | undefined> {
  const definition = (await authzModules().entities?.())?.default
  return definition?.links && ((request) => definition.links!(request))
}

async function resolvePrincipal(event: HamurEvent, owner: string): Promise<EntityRef | null> {
  const { default: definition } = await loadDefinition(owner)
  const principal = await withinAuthz("principal", event, () => definition.principal(event))
  if (principal === null) return null
  if (typeof principal?.type !== "string" || typeof principal.id !== "string")
    throw new DiagnosticError(HAMUR_E2297, {})
  return Object.freeze({ type: principal.type, id: principal.id })
}

/** Makes `principal` the one of the owner of its type, whose resolver then never runs for `event`; the devtools explain form's. */
export async function setPrincipal(event: HamurEvent, principal: EntityRef): Promise<void> {
  const root = principal.type.split("::", 1)[0]!
  const owner = root !== principal.type && Object.hasOwn(authzModules().modules ?? {}, root) ? root : APP
  await memoized(event, resolvePrincipal, owner, async () => Object.freeze({ type: principal.type, id: principal.id }))
}

/** The app's principal, `null` when no one is signed in; the resolver runs once per request, and again after a mutation. */
export async function getPrincipal(event: HamurEvent): Promise<EntityRef | null> {
  return principalOf(event, APP)
}

/** The principal a check of `action` acts as: that of the owner of the action's principal types. */
export async function principalFor(event: HamurEvent, action: string): Promise<EntityRef | null> {
  const { entities, policies } = authzModules()
  const { default: set } = await policies()
  const declared = Object.hasOwn(set.actions, action) ? set.actions[action] : undefined
  if (!declared && !entities) throw new DiagnosticError(HAMUR_E2299, { action: JSON.stringify(action) })
  return principalOf(event, declared?.owner ?? APP)
}

/** The principal of every owner, the app's first, then the modules' by namespace; an owner with none is left out. */
export async function principals(event: HamurEvent): Promise<EntityRef[]> {
  const { entities, modules = {} } = authzModules()
  const owners = [...(entities ? [APP] : []), ...Object.keys(modules).sort()]
  const found = await Promise.all(owners.map((owner) => principalOf(event, owner)))
  return found.filter((principal) => principal !== null)
}

async function principalOf(event: HamurEvent, owner: string): Promise<EntityRef | null> {
  if (requestStore()?.authz === "principal")
    throw new DiagnosticError(
      "HAMUR_E2298",
      "principal of defineEntities asked for the principal (getPrincipal or an authorization check), which waits for it; read the data without a check",
    )
  return memoized(event, resolvePrincipal, owner, () => resolvePrincipal(event, owner))
}
