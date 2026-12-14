import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2299 } from "../../shared/diagnostics/server/HAMUR_E2299.ts"
import { keyOf, formatUid, uidKey, type CedarRecord } from "../../authz/values.ts"
import { show } from "../../authz/validate.ts"
import type { EntityRef } from "../../shared/authz.ts"
import type { HamurEvent } from "../event.ts"
import type { AuthzExplanation, CheckRequest, Decision } from "./authorize.ts"
import type { AuthzSet } from "./define.ts"
import { isPlain, isRef, Mismatch, requestEntities, shown, toValue, type RequestEntities } from "./entities.ts"
import { linkedPolicies } from "./links.ts"

/** Kept by the entities they were made from, so a decision never outlives them. */
const decisions = new WeakMap<RequestEntities, Map<string, Promise<Decision>>>()
const warned = new Set<string>()

/** Only `type` and `id` are shown: what was returned may be a row of a table. */
function refText(value: unknown): string {
  if (!isPlain(value))
    return typeof value === "object" && value !== null ? Object.prototype.toString.call(value) : shown(value)
  const parts = ["type", "id"].filter((key) => Object.hasOwn(value, key)).map((key) => `${key}: ${shown(value[key])}`)
  return parts.length ? `{ ${parts.join(", ")} }` : "{}"
}

const indexKey = (action: string, principal: EntityRef, resourceType: string) =>
  `${action}|${principal.type}|${resourceType}`

function resourceTypes(set: AuthzSet, action: string): string[] {
  const prefix = `${action}|`
  const types = Object.keys(set.index).flatMap((key) => {
    const rest = key.startsWith(prefix) ? key.slice(prefix.length).split("|") : []
    return rest.length === 2 ? [rest[1]!] : []
  })
  return [...new Set(types)]
}

export function checkAction(set: AuthzSet, action: string): void {
  if (!Object.hasOwn(set.actions, action)) throw new DiagnosticError(HAMUR_E2299, { action: JSON.stringify(action) })
}

export function checkResourceType(
  set: AuthzSet,
  action: string,
  principal: EntityRef,
  resourceType: string,
  caller: string,
): void {
  if (Object.hasOwn(set.index, indexKey(action, principal, resourceType))) return
  const types = resourceTypes(set, action)
  if (!types.includes(resourceType))
    throw new DiagnosticError(
      "HAMUR_E2300",
      `${caller} a ${resourceType}; action ${JSON.stringify(action)} applies to ${types.join(", ") || "no resource"}`,
    )
}

/** The policies that can apply, `links` among them; none for a principal type outside `appliesTo`. */
export function candidatesOf(
  set: AuthzSet,
  action: string,
  principal: EntityRef,
  resourceType: string,
  links: AuthzSet["policies"],
): AuthzSet["policies"] {
  const key = indexKey(action, principal, resourceType)
  return Object.hasOwn(set.index, key) ? [...set.index[key]!.map((at) => set.policies[at]!), ...links] : []
}

export function contextOf(set: AuthzSet, action: string, context: unknown, caller: string): CedarRecord {
  const type = set.contexts[action]!
  const given = context === undefined ? {} : context
  try {
    return toValue(given, type, set.entityTypes) as CedarRecord
  } catch (error) {
    if (!(error instanceof Mismatch)) throw error
    throw new DiagnosticError(
      "HAMUR_E2300",
      `${caller} context = ${shown(given)}; the schema declares ${show(type)} for action ${JSON.stringify(action)}`,
    )
  }
}

/** The decision for a signed-in principal; anything that goes wrong on the way throws. */
export async function decide(event: HamurEvent, principal: EntityRef, request: CheckRequest): Promise<Decision> {
  const entities = await requestEntities(event)
  const { set } = entities
  const { action, resource, caller } = request
  checkAction(set, action)
  if (!isRef(resource))
    throw new DiagnosticError("HAMUR_E2300", `${caller.resource} ${refText(resource)}, which is not { type, id }`)
  const uid = { type: resource.type, id: resource.id }
  checkResourceType(set, action, principal, uid.type, caller.resource)
  const context = contextOf(set, action, request.context, caller.context)

  let made = decisions.get(entities)
  if (!made) decisions.set(entities, (made = new Map()))
  const key = [uidKey(principal), JSON.stringify(action), uidKey(uid), keyOf(context)].join(" ")
  let decision = made.get(key)
  if (!decision) made.set(key, (decision = evaluated(event, entities, principal, action, uid, context)))
  return decision
}

async function evaluated(
  event: HamurEvent,
  entities: RequestEntities,
  principal: EntityRef,
  action: string,
  resource: EntityRef,
  context: CedarRecord,
): Promise<Decision> {
  const started = performance.now()
  const before = entities.requested
  const { set } = entities
  const { type, id } = set.actions[action]!
  const [, found, links] = await Promise.all([
    entities.find(principal),
    entities.find(resource),
    linkedPolicies(event, set, principal, resource.type, resource),
  ])
  const candidates = candidatesOf(set, action, principal, resource.type, links)
  const result = await entities.evaluate({ principal, action: { type, id }, resource, context }, candidates)
  const determining = result.determining.map((name): AuthzExplanation["determining"][number] => {
    const { policy } = candidates.find((candidate) => candidate.id === name)!
    return { id: name, effect: policy.effect, file: policy.loc.file, line: policy.loc.line }
  })
  for (const { policy, message, entity } of result.errors) {
    if (warned.has(policy)) continue
    warned.add(policy)
    const { source } = candidates.find((candidate) => candidate.id === policy)!
    event.log
      .child({ name: "hamur" })
      .warn(
        `Cedar policy ${JSON.stringify(policy)} (${source}) erred${entity ? ` on ${formatUid(entity)}` : ""}: ${message}; it counted as not satisfied`,
      )
  }
  if (found && result.decision === "deny") {
    const forbids = determining.map((policy) => JSON.stringify(policy.id)).join(", ")
    event.log.debug(
      `authz deny ${formatUid(principal)} ${action} ${formatUid(resource)} (${forbids ? `forbid ${forbids}` : "no permit"})`,
    )
  }
  return {
    outcome: found ? result.decision : "missing",
    explanation: {
      decision: result.decision,
      determining,
      errors: result.errors.map(({ policy, message }) => ({ id: policy, message })),
      principal,
      entities: entities.requested - before,
      ms: performance.now() - started,
    },
  }
}
