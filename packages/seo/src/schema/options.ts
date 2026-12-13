import type { IdentityNode } from "../schema.ts"
import { DiagnosticError, diagnostic } from "hamur/kit"

export interface ResolvedSchemaOrg {
  enabled: boolean
  identity?: IdentityNode
}

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const IDENTITY_TYPES = ["Organization", "Person", "LocalBusiness"]

/** `seo.schemaOrg`, `true` when unset. */
export function resolveSchemaOrg(value: unknown): ResolvedSchemaOrg {
  if (value === undefined || value === true) return { enabled: true }
  if (value === false) return { enabled: false }
  if (!isObject(value))
    throw new DiagnosticError(
      "HAMUR_E6405",
      diagnostic("HAMUR_E6405", { field: "", shape: "a boolean or an object", shown: show(value) }),
    )
  for (const key of Object.keys(value))
    if (key !== "identity") throw new DiagnosticError("HAMUR_E6413", diagnostic("HAMUR_E6413", { key }))
  const identity = value.identity
  if (identity === undefined) return { enabled: true }
  const type = isObject(identity) ? identity["@type"] : undefined
  if (!isObject(identity) || typeof type !== "string" || !IDENTITY_TYPES.includes(type)) {
    throw new DiagnosticError(
      "HAMUR_E6405",
      diagnostic("HAMUR_E6405", {
        field: ".identity",
        shape: "an object whose @type is Organization, Person or LocalBusiness",
        shown: show(isObject(identity) ? type : identity),
      }),
    )
  }
  if (typeof identity.name !== "string" || identity.name === "")
    throw new DiagnosticError(
      "HAMUR_E6405",
      diagnostic("HAMUR_E6405", { field: ".identity.name", shape: "a non-empty string", shown: show(identity.name) }),
    )
  if ("@id" in identity) throw new DiagnosticError("HAMUR_E6406", diagnostic("HAMUR_E6406", {}))
  return { enabled: true, identity: identity as IdentityNode }
}
