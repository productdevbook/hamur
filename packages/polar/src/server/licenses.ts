import { createError, fail, type ActionFailure } from "hamur/server"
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
const badInput = () => fail(400, { reason: "invalid" as const })
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const validText = (value: unknown, max = 500) =>
  typeof value === "string" && value.length > 0 && value.length <= 2 * max && Array.from(value).length <= max
function validFields(value: unknown) {
  if (value === undefined) return true
  if (!isObject(value) || Array.isArray(value)) return false
  const entries = Object.entries(value)
  return (
    entries.length <= 50 &&
    entries.every(
      ([name, item]) => validText(name, 40) && (validText(item) || Number.isFinite(item) || typeof item === "boolean"),
    )
  )
}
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
    for (const grant of (await access.grants("getLicenses", who))?.grants ?? []) {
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
          if (!isObject(item) || typeof item.label !== "string") throw broken()
          return { id: text(item.id), label: item.label, createdAt: text(item.created_at) }
        }),
      })
    }
    return licenses
  }
  async function validate(benefit: BenefitName, key: string, { activation, conditions, use }: CheckOptions = {}) {
    const path = root + "validate"
    const organization_id = await organizationId()
    const result = await call("POST", path, {
      body: {
        organization_id,
        key,
        external_benefit_id: benefit,
        activation_id: activation,
        conditions,
        increment_usage: use,
      },
    })
    if (!result.ok) {
      if (result.status === 404 || result.status === 422) return null
      if (result.status === 400 && use) return "usage" as const
      throw refused("POST", path, result)
    }
    const row = result.data
    if (!isObject(row) || row.status !== "granted" || row.organization_id !== organization_id) throw broken()
    if (activation && (!isObject(row.activation) || row.activation.id !== activation)) return null
    return row
  }
  async function checkLicense(
    benefit: BenefitName,
    key: string,
    { activation, use, conditions }: CheckOptions = {},
  ): Promise<LicenseCheck | CheckFailure> {
    access.checkBenefit("checkLicense", benefit)
    if (!validText(key) || !validFields(conditions) || (use !== undefined && (!Number.isSafeInteger(use) || use < 0)))
      return badInput()
    if (activation !== undefined) {
      if (typeof activation !== "string" || !uuid.test(activation)) return invalid()
      activation = activation.toLowerCase()
    }
    // A check without a device must not count until we know the key needs none.
    const preflight = use && !activation
    let row = await validate(benefit, key, { activation, conditions, use: preflight ? undefined : use })
    if (row && row !== "usage" && preflight && row.limit_activations === null)
      row = await validate(benefit, key, { conditions, use })
    if (!row) return invalid()
    if (row === "usage") return fail(409, { reason: "usage" })
    if (!activation && row.limit_activations !== null) return fail(403, { reason: "activation" })
    return describe(row, activation ?? null)
  }
  async function deactivateLicense(key: string, activation: string): Promise<void> {
    if (typeof activation !== "string" || !uuid.test(activation)) return
    if (!validText(key)) throw createError({ status: 400, message: "Invalid license key" })
    const path = root + "deactivate"
    const result = await call("POST", path, {
      body: { organization_id: await organizationId(), key, activation_id: activation.toLowerCase() },
    })
    if (!result.ok && result.status !== 404 && result.status !== 422) throw refused("POST", path, result)
  }
  async function activateLicense(
    benefit: BenefitName,
    key: string,
    { label, conditions, meta }: ActivateOptions,
  ): Promise<LicenseCheck | ActivateFailure> {
    access.checkBenefit("activateLicense", benefit)
    if (!validText(key) || !validText(label) || !validFields(conditions) || !validFields(meta)) return badInput()
    // A benefit can have several versions. Polar matches them by external ID only on validate.
    const valid = await validate(benefit, key)
    if (!valid || valid === "usage") return invalid()
    if (valid.limit_activations === null) return describe(valid, null)
    const path = root + "activate"
    const result = await call("POST", path, {
      body: { organization_id: valid.organization_id, key, label, conditions, meta },
    })
    if (!result.ok) {
      if (result.status === 404 || result.status === 422) return invalid()
      if (result.status === 403) return fail(409, { reason: "limit" })
      throw refused("POST", path, result)
    }
    if (!isObject(result.data) || !isObject(result.data.license_key) || result.data.license_key.id !== text(valid.id))
      throw broken()
    return describe(result.data.license_key, text(result.data.id))
  }
  return { getLicenses, checkLicense, activateLicense, deactivateLicense }
}
