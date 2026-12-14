import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import type { EntityUid, HeadScope } from "../../authz/parse.ts"
import { formatUid } from "../../authz/values.ts"
import type { EntityRef } from "../../shared/authz.ts"
import { withinAuthz } from "../context.ts"
import type { HamurEvent } from "../event.ts"
import { authzModules, type AuthzSet } from "./define.ts"
import { isPlain, isRef, shown } from "./entities.ts"

const SLOTS = ["principal", "resource"] as const
const KEYS: readonly string[] = ["template", ...SLOTS]

const targetOf = (scope: HeadScope) => (scope.kind === "any" ? null : scope.kind === "is" ? scope.in : scope.entity)

function fill(scope: HeadScope, value: EntityRef): HeadScope {
  const entity: EntityUid = { kind: "entity", type: value.type, id: value.id, loc: scope.loc }
  if (scope.kind === "any") return scope
  return scope.kind === "is" ? { ...scope, in: entity } : { ...scope, entity }
}

/** Each link as a policy, under its template's id; a link gives exactly the slots its template has, as in Cedar. `origin` names the list in an error. */
export function linkTemplates(
  set: Pick<AuthzSet, "policies" | "entityTypes">,
  links: unknown,
  origin: string,
): AuthzSet["policies"][number][] {
  if (typeof links !== "object" || typeof (links as Iterable<unknown> | null)?.[Symbol.iterator] !== "function")
    throw new DiagnosticError("HAMUR_E2306", `${origin} ${shown(links)}, which is not a list of template links`)
  let pending = false
  const list = Array.from(links as Iterable<unknown>, (link) => {
    if (link instanceof Promise) {
      pending = true
      link.catch(() => {})
    }
    return link
  })
  if (pending) throw new DiagnosticError("HAMUR_E2306", `${origin} a list of promises; await them with Promise.all`)
  const templates = new Map(set.policies.filter(({ policy }) => policy.template).map((entry) => [entry.id, entry]))
  return list.map((link) => {
    if (!isPlain(link))
      throw new DiagnosticError(
        "HAMUR_E2307",
        "a template link is a plain object with template, principal and resource",
      )
    const template = templates.get(link.template as string)
    if (!template)
      throw new DiagnosticError("HAMUR_E2307", `template link names ${shown(link.template)}, which is not a template`)
    const named = `template link of ${JSON.stringify(template.id)}`
    const unknown = Object.keys(link).find((key) => !KEYS.includes(key) && link[key] !== undefined)
    if (unknown !== undefined)
      throw new DiagnosticError("HAMUR_E2307", `${named} has ${JSON.stringify(unknown)}; a link has ${KEYS.join(", ")}`)
    const policy = { ...template.policy, template: false }
    for (const slot of SLOTS) {
      const value = link[slot]
      const open = targetOf(policy[slot])?.kind === "slot"
      if (value === undefined) {
        if (open) throw new DiagnosticError("HAMUR_E2307", `${named} has no ${slot}, and the template has ?${slot}`)
        continue
      }
      if (!open) throw new DiagnosticError("HAMUR_E2307", `${named} has a ${slot}, and the template has no ?${slot}`)
      if (!isRef(value))
        throw new DiagnosticError("HAMUR_E2307", `${named} has a ${slot} that is not { type, id }, both strings`)
      const type = set.entityTypes.get(value.type)
      // A forbid whose link names no entity of the schema would never hold.
      if (!type || (type.enum && !type.enum.includes(value.id)))
        throw new DiagnosticError(
          "HAMUR_E2307",
          `${named} has ${slot} ${formatUid(value)}; the schema declares no such entity`,
        )
      policy[slot] = fill(policy[slot], value)
    }
    return { ...template, policy }
  })
}

/** The policies `links` of `defineEntities` gives one check; without a resource, those of a list. */
export async function linkedPolicies(
  event: HamurEvent,
  set: AuthzSet,
  principal: EntityRef,
  resourceType: string,
  resource?: EntityRef,
): Promise<AuthzSet["policies"]> {
  const { default: definition } = await authzModules().entities()
  if (!definition.links) return []
  const request = { principal, resourceType, event, ...(resource ? { resource: { ...resource } } : {}) }
  const links = await withinAuthz("links", event, () => definition.links!(request))
  return linkTemplates(set, links, "links of defineEntities returned")
}
