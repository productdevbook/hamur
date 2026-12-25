import { fail, type ActionFailure } from "hamur/server"
import type { BenefitName } from "../index.ts"
import type { Access, Who } from "./access.ts"
import { deletedAt } from "./copy.ts"
import { linkTo } from "./links.ts"
import { refused, unreadable } from "./request.ts"
import type { Shop } from "./shop.ts"
import { isObject } from "./state.ts"

export type Conditions = Record<string, string | number | boolean>
export interface LicenseCheck {
  id: string
  customer: string | null
  expiresAt: string | null
  usage: number
  usageLimit: number | null
  activation: string | null
}
export interface License extends Omit<LicenseCheck, "customer" | "activation"> {
  benefit: BenefitName
  key: string
  status: "granted" | "revoked" | "disabled"
  activations: Array<{ id: string; label: string; createdAt: string }>
  activationLimit: number | null
}
export type CheckOptions = { activation?: string; use?: number; conditions?: Conditions }
export type ActivateOptions = { label: string; conditions?: Conditions; meta?: Conditions }
export type CheckFailure = ActionFailure<{ reason: "invalid" | "usage" | "activation" }>
export type ActivateFailure = ActionFailure<{ reason: "invalid" | "limit" }>
const root = "/v1/license-keys/"
const invalid = () => fail(403, { reason: "invalid" as const })
const broken = () => unreadable("answered with an incomplete license key")
function text(value: unknown) {
  if (typeof value !== "string" || !value) throw broken()
  return value
}
function count(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw broken()
  return value
}
function fields(row: Record<string, unknown>) {
  return {
    id: text(row.id),
    expiresAt: row.expires_at === null ? null : text(row.expires_at),
    usage: count(row.usage),
    usageLimit: row.limit_usage === null ? null : count(row.limit_usage),
  }
}

export function createLicenses(
  { call, server, database }: Pick<Shop, "call" | "server" | "database">,
  access: Pick<Access, "grants" | "checkBenefit">,
) {
  async function organization() {
    const path = "/v1/products/"
    const result = await call("GET", path, { query: { limit: 1 } })
    if (!result.ok) throw refused("GET", path, result)
    const row = isObject(result.data) && Array.isArray(result.data.items) && result.data.items[0]
    if (!isObject(row)) throw unreadable("did not return a product with an organization")
    return text(row.organization_id)
  }
  let org: Promise<string> | undefined
  const organizationId = () =>
    (org ??= organization().catch((error) => {
      org = undefined
      throw error
    }))
  const ids = new Map<string, Promise<string>>()
  async function lookup(benefit: string) {
    const path = "/v1/benefits/external/" + encodeURIComponent(benefit)
    const result = await call("GET", path)
    if (!result.ok) throw refused("GET", path, result)
    if (!isObject(result.data) || result.data.external_id !== benefit)
      throw unreadable("did not return the requested benefit")
    return text(result.data.id)
  }
  function benefitId(benefit: string) {
    if (!ids.has(benefit))
      ids.set(
        benefit,
        lookup(benefit).catch((error) => {
          ids.delete(benefit)
          throw error
        }),
      )
    return ids.get(benefit)!
  }
  async function describe(row: Record<string, unknown>, activation: string | null): Promise<LicenseCheck> {
    const buyer = row.customer
    let customer: string | null = null
    if (
      isObject(buyer) &&
      buyer.deleted_at === null &&
      typeof buyer.external_id === "string" &&
      buyer.id === row.customer_id
    ) {
      const db = database()
      const link = await linkTo(db, server, buyer.external_id)
      const id = link ? (link.endedAt || link.polarId !== buyer.id ? null : link.id) : buyer.external_id
      if (id && !(await deletedAt(db, server, id))) customer = id
    }
    return { ...fields(row), customer, activation }
  }
  async function getLicenses(who: Who): Promise<License[]> {
    const licenses: License[] = []
    for (const grant of await access.grants("getLicenses", who)) {
      if (!grant.licenseKey) continue
      const path = root + encodeURIComponent(grant.licenseKey)
      const result = await call("GET", path)
      if (!result.ok) {
        if (result.status === 404) continue
        throw refused("GET", path, result)
      }
      const row = result.data
      if (
        !isObject(row) ||
        row.id !== grant.licenseKey ||
        !Array.isArray(row.activations) ||
        (row.status !== "granted" && row.status !== "disabled" && row.status !== "revoked")
      )
        throw broken()
      if (grant.to === "member" && (!grant.member || row.member_id !== grant.member)) continue
      licenses.push({
        ...fields(row),
        benefit: grant.benefit as BenefitName,
        key: text(row.key),
        status: row.status,
        activationLimit: row.limit_activations === null ? null : count(row.limit_activations),
        activations: row.activations.map((item) => {
          if (!isObject(item)) throw broken()
          return { id: text(item.id), label: text(item.label), createdAt: text(item.created_at) }
        }),
      })
    }
    return licenses
  }
  async function checkLicense(
    benefit: BenefitName,
    key: string,
    { activation, use, conditions }: CheckOptions = {},
  ): Promise<LicenseCheck | CheckFailure> {
    access.checkBenefit("checkLicense", benefit)
    const path = root + "validate"
    const body = {
      organization_id: await organizationId(),
      key,
      external_benefit_id: benefit,
      activation_id: activation,
      conditions,
    }
    // Polar accepts a key without a device even when all its places are taken. Check before counting.
    const preflight = use && !activation
    for (const increment_usage of preflight ? [undefined, use] : [use]) {
      const result = await call("POST", path, { body: { ...body, increment_usage } })
      if (!result.ok) {
        if (result.status === 404) return invalid()
        if (result.status === 400 && increment_usage) return fail(409, { reason: "usage" })
        throw refused("POST", path, result)
      }
      const row = result.data
      if (!isObject(row) || row.status !== "granted" || row.organization_id !== body.organization_id) throw broken()
      if (!activation && row.limit_activations !== null) return fail(403, { reason: "activation" })
      if (activation && (!isObject(row.activation) || row.activation.id !== activation)) return invalid()
      if (!preflight || increment_usage) return describe(row, activation ?? null)
    }
    throw broken()
  }
  async function deactivateLicense(key: string, activation: string): Promise<void> {
    const path = root + "deactivate"
    const result = await call("POST", path, {
      body: { organization_id: await organizationId(), key, activation_id: activation },
    })
    if (!result.ok && result.status !== 404) throw refused("POST", path, result)
  }
  async function activateLicense(
    benefit: BenefitName,
    key: string,
    { label, conditions, meta }: ActivateOptions,
  ): Promise<LicenseCheck | ActivateFailure> {
    access.checkBenefit("activateLicense", benefit)
    const [organization_id, id] = await Promise.all([organizationId(), benefitId(benefit)])
    const path = root + "activate"
    const result = await call("POST", path, { body: { organization_id, key, label, conditions, meta } })
    if (!result.ok) {
      if (result.status === 404) return invalid()
      if (result.status !== 403) throw refused("POST", path, result)
      const check = root + "validate"
      const probe = await call("POST", check, { body: { organization_id, key, external_benefit_id: benefit } })
      if (probe.ok) return fail(409, { reason: "limit" })
      if (probe.status === 404) return invalid()
      throw refused("POST", check, probe)
    }
    if (!isObject(result.data)) throw broken()
    const activation = text(result.data.id)
    const row = result.data.license_key
    if (
      !isObject(row) ||
      row.benefit_id !== id ||
      row.organization_id !== organization_id ||
      row.status !== "granted"
    ) {
      await deactivateLicense(key, activation)
      return invalid()
    }
    return describe(row, activation)
  }
  return { getLicenses, checkLicense, activateLicense, deactivateLicense }
}
