import { DiagnosticError, isEnvRef } from "hamur/kit"
import type { EnvRef } from "hamur"
import { isAppPath } from "./app-path.ts"
import type { PolarConfig, PolarInterval, PolarProduct, PolarServer } from "./types.ts"
import { HAMUR_E7201 } from "./diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7202 } from "./diagnostics/HAMUR_E7202.ts"
import { HAMUR_E7213 } from "./diagnostics/HAMUR_E7213.ts"

const KEYS = ["products", "meters", "server", "accessToken", "webhookSecret", "customer", "redirect"]
const PRODUCT_KEYS = ["benefits", "interval", "intervalCount", "per"]
const REDIRECTS = { pricing: "/pricing", account: "/account" }
const INTERVALS: readonly PolarInterval[] = ["day", "week", "month", "year"]
const SERVERS: readonly PolarServer[] = ["production", "sandbox", "fake"]

export type SecretKey = "accessToken" | "webhookSecret"

export interface ResolvedPolarOptions {
  products: Record<string, PolarProduct>
  meters: string[]
  /** As configured; `chooseServer` gives the one in use. */
  server?: PolarServer
  accessToken?: EnvRef
  webhookSecret?: EnvRef
  customer?: string
  redirect: Required<NonNullable<PolarConfig["redirect"]>>
}

export const shown = (value: unknown): string =>
  typeof value === "function" ? "a function" : String(JSON.stringify(value))

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const invalid = (subject: string, expected: string, value: unknown) =>
  new DiagnosticError(HAMUR_E7201, { subject, expected, shown: shown(value) })

const oneOf = (names: readonly string[]): string => `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`

function checkKeys(label: string, value: Record<string, unknown>, keys: string[]): void {
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw invalid(`a key of ${label}`, oneOf(keys), key)
}

function names(label: string, value: unknown): string[] {
  if (!Array.isArray(value)) throw invalid(label, "an array of external IDs", value)
  for (const name of value)
    if (typeof name !== "string" || name === "") throw invalid(`an entry of ${label}`, "a non-empty string", name)
  return [...value]
}

function choice<T extends string>(label: string, value: unknown, allowed: readonly T[]): T {
  const found = allowed.find((name) => name === value)
  if (found === undefined) throw invalid(label, oneOf(allowed.map((name) => JSON.stringify(name))), value)
  return found
}

function resolveProduct(name: string, input: unknown): PolarProduct {
  if (name === "") throw invalid("a key of polar.products", "a non-empty string", name)
  const label = `polar.products[${JSON.stringify(name)}]`
  if (!isObject(input)) throw invalid(label, "an object with benefits", input)
  checkKeys(label, input, PRODUCT_KEYS)
  const benefits = names(`${label}.benefits`, input.benefits)
  const base: PolarProduct = { benefits }
  if (input.per !== undefined) base.per = choice(`${label}.per`, input.per, ["seat", "unit"] as const)
  const { intervalCount } = input
  if (input.interval === undefined) {
    if (intervalCount !== undefined)
      throw invalid(`${label}.interval`, `${oneOf(INTERVALS.map(shown))} beside intervalCount`, undefined)
    return base
  }
  const interval = choice(`${label}.interval`, input.interval, INTERVALS)
  if (intervalCount === undefined) return { ...base, interval }
  if (!Number.isSafeInteger(intervalCount) || (intervalCount as number) < 1)
    throw invalid(`${label}.intervalCount`, "a whole number from 1", intervalCount)
  return { ...base, interval, intervalCount: intervalCount as number }
}

/** No value is repeated in the error: a secret pasted into the config would be in it. */
function secret(key: SecretKey, value: unknown): EnvRef {
  if (!isEnvRef(value)) throw new DiagnosticError(HAMUR_E7202, { key })
  return value
}

function resolveRedirect(input: unknown): ResolvedPolarOptions["redirect"] {
  if (!isObject(input)) throw invalid("polar.redirect", "an object with pricing and account", input)
  checkKeys("polar.redirect", input, Object.keys(REDIRECTS))
  const path = (key: keyof typeof REDIRECTS): string => {
    const value = input[key] ?? REDIRECTS[key]
    if (!isAppPath(value))
      throw new DiagnosticError(HAMUR_E7213, { subject: `polar.redirect.${key}`, shown: shown(value) })
    return value
  }
  return { pricing: path("pricing"), account: path("account") }
}

/** The checked options, or the load error of the first value that is wrong. */
export function resolveOptions(input: unknown = {}): ResolvedPolarOptions {
  if (!isObject(input)) throw invalid("polar", "an object", input)
  checkKeys("polar", input, KEYS)
  const { products, meters = [], server, accessToken, webhookSecret, customer, redirect = {} } = input
  if (!isObject(products)) throw invalid("polar.products", "an object of products by external ID", products)
  if (customer !== undefined && (typeof customer !== "string" || customer === ""))
    throw invalid("polar.customer", 'the path of a file, such as "server/customer.ts"', customer)
  return {
    products: Object.fromEntries(
      Object.entries(products).map(([name, product]) => [name, resolveProduct(name, product)]),
    ),
    meters: names("polar.meters", meters),
    ...(server === undefined ? {} : { server: choice("polar.server", server, SERVERS) }),
    ...(accessToken === undefined ? {} : { accessToken: secret("accessToken", accessToken) }),
    ...(webhookSecret === undefined ? {} : { webhookSecret: secret("webhookSecret", webhookSecret) }),
    ...(customer === undefined ? {} : { customer }),
    redirect: resolveRedirect(redirect),
  }
}
