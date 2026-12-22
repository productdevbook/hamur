import { createError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import type { ActionName, ContextOf, EntityRef, PrincipalOf, ResourceOf } from "../../shared/authz.ts"
import { keepUnstored, notePrerenderCheck } from "../cache.ts"
import { requestStore } from "../context.ts"
import type { HamurEvent } from "../event.ts"
import { memoized } from "../memo.ts"
import { authzModules, principalFor } from "./define.ts"
import { noteDecision } from "./record.ts"

/** The `authorize` key of `defineHandler`, checked after `input` and before `handler` on every path. */
export type HandlerAuthorize<I = unknown> = {
  [A in ActionName]: {
    /** A string literal; the build reads it. */
    action: A
    resource(input: I, event: HamurEvent): EntityRef<ResourceOf<A>> | Promise<EntityRef<ResourceOf<A>>>
    context?(input: I, event: HamurEvent): ContextOf<A> | Promise<ContextOf<A>>
    /** A literal: the status of a deny, 403 without it. */
    denyStatus?: 403 | 404
  }
}[ActionName]

export interface AuthzExplanation {
  decision: "allow" | "deny"
  /** The satisfied forbids on a deny, the satisfied permits on an allow. */
  determining: Array<{ id: string; effect: "permit" | "forbid"; file: string; line: number }>
  errors: Array<{ id: string; message: string }>
  principal: EntityRef | null
  /** Loaded for this check. */
  entities: number
  ms: number
}

export interface Decision {
  outcome: "allow" | "deny" | "missing" | "anonymous"
  explanation: AuthzExplanation
}

export interface CheckRequest {
  action: string
  resource: unknown
  context: unknown
  /** How an error names where the resource and the context came from. */
  caller: { resource: string; context: string }
}

const loadEngine = () => authzModules().engine()

const anonymous = (): Decision => ({
  outcome: "anonymous",
  explanation: { decision: "deny", determining: [], errors: [], principal: null, entities: 0, ms: 0 },
})

/** Every decision starts here, so no cache keeps what depends on it. */
export function keepDecisionUnstored(event: HamurEvent): void {
  keepUnstored(event)
  const current = requestStore()?.event
  if (current && current !== event) keepUnstored(current)
}

/** The decision for the request's principal, or for `as`. */
async function decision(
  event: HamurEvent,
  action: string,
  request: () => CheckRequest | Promise<CheckRequest>,
  as?: EntityRef,
): Promise<Decision> {
  keepDecisionUnstored(event)
  const principal = as ?? (await principalFor(event, action))
  if (!principal) return anonymous()
  const asked = await request()
  const { decide } = await memoized(event, loadEngine, "", loadEngine)
  const decided = await decide(event, principal, asked)
  noteDecision(event, asked, decided)
  return decided
}

/** Only an allow passes; the error holds no `data`. */
function enforce({ outcome }: Decision, denyStatus: 403 | 404 = 403): void {
  if (outcome === "allow") return
  throw createError({ status: outcome === "anonymous" ? 401 : outcome === "missing" ? 404 : denyStatus })
}

const asked = (
  name: string,
  action: string,
  resource: unknown,
  options: { context?: unknown } | undefined,
): CheckRequest => ({
  action,
  resource,
  context: options?.context,
  caller: { resource: `${name} got`, context: `${name} got` },
})

/** Returns when the request's principal may do `action` on `resource`, else throws 401, 404 or `denyStatus`. */
export async function authorize<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A>; denyStatus?: 403 | 404 },
): Promise<void> {
  enforce(await decision(event, action, () => asked("authorize", action, resource, options)), options?.denyStatus)
}

/** Whether the principal may; `false` when no one is signed in and for a resource that does not exist. */
export async function can<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A> },
): Promise<boolean> {
  return (await decision(event, action, () => asked("can", action, resource, options))).outcome === "allow"
}

/** `can` for a principal the caller names: one whose right must still hold while it makes no request. */
export async function canAs<A extends ActionName>(
  event: HamurEvent,
  principal: EntityRef<PrincipalOf<A>>,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A> },
): Promise<boolean> {
  const as = { type: principal.type, id: principal.id }
  return (await decision(event, action, () => asked("canAs", action, resource, options), as)).outcome === "allow"
}

/** `can` per resource, in order; the entities load together. */
export function canEach<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resources: readonly EntityRef<ResourceOf<A>>[],
  options?: { context?: ContextOf<A> },
): Promise<boolean[]> {
  return Promise.all(
    resources.map(
      async (resource) =>
        (await decision(event, action, () => asked("canEach", action, resource, options))).outcome === "allow",
    ),
  )
}

/** A copy of `value` without each key whose action is denied on `resource`; an error, a missing resource and no principal deny. */
export async function redact<T extends object, K extends keyof T, A extends ActionName>(
  event: HamurEvent,
  value: T,
  resource: EntityRef<ResourceOf<A>>,
  fields: { [P in K]: A },
): Promise<Omit<T, K> & Partial<Pick<T, K>>> {
  const byAction = new Map<A, string[]>()
  for (const [key, action] of Object.entries(fields) as [string, A][]) {
    const keys = byAction.get(action)
    if (keys) keys.push(key)
    else byAction.set(action, [key])
  }
  const copy = { ...value } as object as Record<string, unknown>
  await Promise.all(
    [...byAction].map(async ([action, keys]) => {
      const [allowed] = await canEach(event, action, [resource])
      if (!allowed) for (const key of keys) delete copy[key]
    }),
  )
  return copy as Omit<T, K> & Partial<Pick<T, K>>
}

/** The decision with the policies that made it. */
export async function explain<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A> },
): Promise<AuthzExplanation> {
  return (await decision(event, action, () => asked("explain", action, resource, options))).explanation
}

const KEYS = ["action", "resource", "context", "denyStatus"]

/** The checks of the build at definition, for a handler no door exports. */
export function checkAuthorizeKey(authorize: unknown): void {
  if (typeof authorize !== "object" || authorize === null || Array.isArray(authorize))
    throw new DiagnosticError("HAMUR_E2294", "authorize must be an object literal; the build reads its action")
  for (const key of Object.keys(authorize))
    if (!KEYS.includes(key))
      throw new DiagnosticError("HAMUR_E2294", `authorize has no ${JSON.stringify(key)} (it takes: ${KEYS.join(", ")})`)
  const { action, resource, context, denyStatus } = authorize as Record<string, unknown>
  if (typeof action !== "string") throw new DiagnosticError("HAMUR_E2294", "authorize.action must be a string literal")
  if (typeof resource !== "function") throw new DiagnosticError("HAMUR_E2294", "authorize.resource must be a function")
  if (context !== undefined && typeof context !== "function")
    throw new DiagnosticError("HAMUR_E2294", "authorize.context must be a function")
  if (denyStatus !== undefined && denyStatus !== 403 && denyStatus !== 404)
    throw new DiagnosticError("HAMUR_E2294", "authorize.denyStatus must be 403 or 404")
}

/** `HandlerAuthorize` of any schema, one without actions included. */
interface AnyAuthorize {
  action: string
  resource(input: any, event: HamurEvent): unknown
  context?(input: any, event: HamurEvent): unknown
  denyStatus?: 403 | 404
}

/** The check of a handler's `authorize` key; `name` is `<file>#<export>`. */
export async function authorizeHandler(
  event: HamurEvent,
  authorize: AnyAuthorize,
  input: unknown,
  name: string,
): Promise<void> {
  const held = notePrerenderCheck(event, name)
  if (held) await held
  const made = await decision(event, authorize.action, async () => {
    const [resource, context] = await Promise.all([authorize.resource(input, event), authorize.context?.(input, event)])
    const caller = { resource: `${name} authorize.resource returned`, context: `${name} authorize.context returned` }
    return { action: authorize.action, resource, context, caller }
  })
  enforce(made, authorize.denyStatus)
}
