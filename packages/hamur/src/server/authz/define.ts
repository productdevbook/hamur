import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2296, HAMUR_E2297 } from "../../shared/diagnostics/texts/server.ts"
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
  readonly actions: Readonly<Record<string, { type: string; id: string; groups: readonly EntityRef[] }>>
}

export interface AuthzModules {
  entities(): Promise<{ default: EntitiesDefinition }>
  policies(): Promise<{ default: AuthzSet }>
  /** Only `check.ts` and `where.ts` import the engine, so an app without policies bundles none. */
  engine(): Promise<typeof import("./check.ts")>
  where?(): Promise<typeof import("./where.ts")>
}

let modules: AuthzModules | undefined

/** Called by the server entry of an app with `server/policies/entities.ts`; the modules load at the first check. */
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

async function resolvePrincipal(event: HamurEvent): Promise<EntityRef | null> {
  const { default: definition } = await authzModules().entities()
  const principal = await withinAuthz("principal", event, () => definition.principal(event))
  if (principal === null) return null
  if (typeof principal?.type !== "string" || typeof principal.id !== "string")
    throw new DiagnosticError(HAMUR_E2297, {})
  return Object.freeze({ type: principal.type, id: principal.id })
}

/** Makes `principal` the one `getPrincipal(event)` answers, so the resolver never runs for `event`; the devtools explain form's. */
export async function setPrincipal(event: HamurEvent, principal: EntityRef): Promise<void> {
  await memoized(event, resolvePrincipal, "", async () => Object.freeze({ type: principal.type, id: principal.id }))
}

/** The request's principal, `null` when no one is signed in; the resolver runs once per request, and again after a mutation. */
export async function getPrincipal(event: HamurEvent): Promise<EntityRef | null> {
  if (requestStore()?.authz === "principal")
    throw new DiagnosticError(
      "HAMUR_E2298",
      "principal of defineEntities asked for the principal (getPrincipal or an authorization check), which waits for it; read the data without a check",
    )
  return memoized(event, resolvePrincipal, "", () => resolvePrincipal(event))
}
