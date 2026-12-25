import { perOf } from "../pricing.ts"
import type { Database } from "@hamur/db"
import { HAMUR_W7232 } from "../diagnostics/HAMUR_W7232.ts"
import { useLogger } from "hamur/server"
import { diagnostic, DiagnosticError } from "hamur/server/internal"
import type { ProductName } from "../index.ts"
import type { PolarInterval, PolarServer } from "../types.ts"
import type { Names } from "./billing.ts"
import { isMissing, refused, unreadable, type PolarCall } from "./request.ts"
import { INTERVALS, isObject } from "./state.ts"
import { HAMUR_E7217 } from "../diagnostics/HAMUR_E7217.ts"

/** A product of the config as Polar sells it. */
export interface Product {
  name: ProductName
  title: string
  description: string | null
  /** `null` for a one-time purchase. */
  interval: PolarInterval | null
  /** Every how many intervals it is paid; `null` for a one-time purchase. */
  intervalCount: number | null
  /** `null` without a trial. */
  trialDays: number | null
  prices: { amount: number; currency: string }[]
  per: "seat" | "unit" | null
  least: number | null
  most: number | null
  tiering: "volume" | "graduated" | null
  tiers: { upTo: number | null; amount: number }[]
  tierCurrency: string | null
  /** The only active price, in the smallest unit of its currency. `null` unless it is fixed and positive. */
  price: { amount: number; currency: string } | null
}

export interface ProductsOptions {
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  now(): number
}

export interface Products {
  getProducts(): Promise<Product[]>
  /** The external ID of the product with Polar's ID; `null` for one without, and for one Polar does not have. */
  externalIdOf(polarId: string): Promise<string | null>
  /** Stores what Polar said of a product at `asOf`; `false` for what is no product. */
  store(data: unknown, asOf: Date): Promise<boolean>
  /** Reads a product from Polar and stores it. */
  refresh(polarId: string): Promise<void>
  /** Reads the products of the config from Polar, and those the copy has on sale that Polar no longer lists. */
  refreshAll(): Promise<void>
}

interface Row {
  pricing: string | null
  polar_id: string
  external_id: string | null
  title: string
  description: string | null
  billing_interval: PolarInterval | null
  /** `null` too in a row from before the column. */
  interval_count: number | null
  trial_days: number | null
  amount: number | string | null
  currency: string | null
  /** 1 on sale, -1 current but archived, 0 an older version or an old copy to check again. */
  on_sale: number
}

const LONGEST_PAGE = 100
const DAYS: Record<PolarInterval, number> = { day: 1, week: 7, month: 30, year: 365 }

const isInterval = (value: unknown): value is PolarInterval => INTERVALS.has(value)

function fixedPrice(prices: unknown): { amount: number; currency: string } | undefined {
  if (!Array.isArray(prices)) return undefined
  let total: { amount: number; currency: string } | undefined
  for (const price of prices) {
    if (!isObject(price)) return undefined
    if (price.is_archived === true) continue
    if (total || price.amount_type !== "fixed") return undefined
    const { price_amount: amount, price_currency: currency } = price
    if (typeof amount !== "number" || !(amount > 0) || typeof currency !== "string") return undefined
    total = { amount, currency }
  }
  return total
}

type Pricing = Pick<Product, "prices" | "per" | "least" | "most" | "tiering" | "tiers" | "tierCurrency">

function pricingOf(input: unknown): Pricing {
  const prices = Array.isArray(input) ? input.filter(isObject).filter((p) => !p.is_archived) : []
  const per = perOf(prices) ?? null
  const fixed = prices.flatMap((p) =>
    p.amount_type === "fixed" &&
    typeof p.price_currency === "string" &&
    typeof p.price_amount === "number" &&
    p.price_amount > 0
      ? [{ currency: p.price_currency, amount: p.price_amount }]
      : [],
  )
  const result: Pricing = { prices: [], per, least: null, most: null, tiering: null, tiers: [], tierCurrency: null }
  const rates = prices.filter((p) => p.amount_type === per + "_based")
  if (fixed.length + rates.length === prices.length && new Set(fixed.map((p) => p.currency)).size === fixed.length)
    result.prices = fixed
  const rate = rates[0]
  if (!rate || !per) return result
  result.least = typeof rate.minimum_units === "number" ? rate.minimum_units : 1
  result.most = typeof rate.maximum_units === "number" ? rate.maximum_units : null
  const schedule = rate.tiers
  if (
    rates.length !== 1 ||
    !isObject(schedule) ||
    !Array.isArray(schedule.tiers) ||
    !["volume", "graduated"].includes(String(schedule.type)) ||
    typeof rate.price_currency !== "string"
  )
    return result
  const tiers: Pricing["tiers"] = []
  for (const tier of schedule.tiers) {
    if (
      !isObject(tier) ||
      typeof tier.unit_amount !== "string" ||
      !tier.unit_amount.trim() ||
      !Number.isFinite(Number(tier.unit_amount)) ||
      (tier.bound != null && typeof tier.bound !== "number")
    )
      return result
    tiers.push({ upTo: tier.bound ?? null, amount: Number(tier.unit_amount) })
  }
  return {
    ...result,
    tiers,
    tiering: schedule.type === "volume" ? "volume" : "graduated",
    tierCurrency: rate.price_currency,
  }
}

function rowOf(data: unknown): Row | undefined {
  if (!isObject(data) || typeof data.id !== "string" || typeof data.name !== "string") return undefined
  const { external_id: externalId, description, recurring_interval: interval, recurring_interval_count: every } = data
  const { trial_interval: trial, trial_interval_count: count } = data
  const price = fixedPrice(data.prices)
  return {
    pricing: JSON.stringify(pricingOf(data.prices)),
    polar_id: data.id,
    external_id: typeof externalId === "string" ? externalId : null,
    title: data.name,
    description: typeof description === "string" ? description : null,
    billing_interval: isInterval(interval) ? interval : null,
    interval_count: isInterval(interval) ? (typeof every === "number" && every > 0 ? every : 1) : null,
    trial_days: isInterval(trial) && typeof count === "number" && count > 0 ? DAYS[trial] * count : null,
    amount: price?.amount ?? null,
    currency: price?.currency ?? null,
    on_sale: data.is_current !== true || typeof data.is_archived !== "boolean" ? 0 : data.is_archived ? -1 : 1,
  }
}

/** `getProducts` and the names of Polar's product IDs, out of `polar_products`. A change of a product may give it a new ID, so one external ID can have several rows. */
export function createProducts({ server, names, database, call, now }: ProductsOptions): Products {
  async function write(row: Row, asOf: Date): Promise<void> {
    const db = database()
    const {
      pricing,
      polar_id,
      external_id,
      title,
      description,
      billing_interval,
      interval_count,
      trial_days,
      amount,
      currency,
      on_sale,
    } = row
    const written =
      db.dialect === "mysql"
        ? // MySQL sets the columns from left to right, so `as_of` is compared in each and set last.
          await db.run`insert into polar_products (server, pricing,polar_id, external_id, title, description, billing_interval, interval_count, trial_days, amount, currency, on_sale, as_of) values (${server},${pricing}, ${polar_id}, ${external_id}, ${title}, ${description}, ${billing_interval}, ${interval_count}, ${trial_days}, ${amount}, ${currency}, ${on_sale}, ${asOf}) on duplicate key update pricing=if(values(as_of)>=as_of or pricing is null,values(pricing),pricing),external_id = if(values(as_of) >= as_of, values(external_id), external_id), title = if(values(as_of) >= as_of, values(title), title), description = if(values(as_of) >= as_of, values(description), description), billing_interval = if(values(as_of) >= as_of, values(billing_interval), billing_interval), interval_count = if(values(as_of) >= as_of or (interval_count is null and billing_interval = values(billing_interval)), values(interval_count), interval_count), trial_days = if(values(as_of) >= as_of, values(trial_days), trial_days), amount = if(values(as_of) >= as_of, values(amount), amount), currency = if(values(as_of) >= as_of, values(currency), currency), on_sale = if(values(as_of) >= as_of, values(on_sale), on_sale), as_of = greatest(values(as_of), as_of)`
        : await db.run`insert into polar_products (server, pricing,polar_id, external_id, title, description, billing_interval, interval_count, trial_days, amount, currency, on_sale, as_of) values (${server},${pricing}, ${polar_id}, ${external_id}, ${title}, ${description}, ${billing_interval}, ${interval_count}, ${trial_days}, ${amount}, ${currency}, ${on_sale}, ${asOf}) on conflict (server, polar_id) do update set pricing=excluded.pricing,external_id = excluded.external_id, title = excluded.title, description = excluded.description, billing_interval = excluded.billing_interval, interval_count = excluded.interval_count, trial_days = excluded.trial_days, amount = excluded.amount, currency = excluded.currency, on_sale = excluded.on_sale, as_of = excluded.as_of where polar_products.as_of <= excluded.as_of`
    if (db.dialect !== "mysql" && !written.changes)
      await db.run`update polar_products set pricing=${pricing} where server=${server} and polar_id=${polar_id} and pricing is null`
    // A newer webhook may predate the migration. The interval is fixed for this Polar product ID.
    // MySQL does this in the upsert because clients can count an unchanged row as affected.
    if (db.dialect !== "mysql" && !written.changes && interval_count !== null)
      await db.run`update polar_products set interval_count = ${interval_count} where server = ${server} and polar_id = ${polar_id} and billing_interval = ${billing_interval} and interval_count is null`
  }

  /** Prefer an on-sale version over an archived one with the same name, then the newest answer. */
  async function currentProducts(): Promise<Map<string, Row>> {
    const rows = await database()
      .sql<Row>`select pricing,polar_id, external_id, title, description, billing_interval, interval_count, trial_days, amount, currency, on_sale from polar_products where server = ${server} and on_sale <> 0 and external_id is not null order by on_sale, as_of, polar_id`
    return new Map(rows.map((row) => [row.external_id!, row]))
  }

  /** Asks Polar for the products `missing`, all in one request; Polar's IDs of those it has. */
  async function fill(missing: string[]): Promise<Set<string>> {
    const path = "/v1/products/"
    const found = new Set<string>()
    for (let from = 0; from < missing.length; from += LONGEST_PAGE) {
      const query = {
        external_id: missing.slice(from, from + LONGEST_PAGE),
        catalog_status: "live",
        limit: LONGEST_PAGE,
      }
      const answer = await call("GET", path, { query })
      if (!answer.ok) throw refused("GET", path, answer)
      const rows =
        isObject(answer.data) && Array.isArray(answer.data.items) ? answer.data.items.map(checked) : [undefined]
      const asOf = answer.at ?? new Date(now())
      for (const row of rows) {
        if (!row) throw unreadable(`answered GET ${path} without a list of products`)
        await write(row, asOf)
        found.add(row.polar_id)
      }
    }
    return found
  }

  async function read(polarId: string): Promise<Row | undefined> {
    const path = `/v1/products/${encodeURIComponent(polarId)}`
    const answer = await call("GET", path)
    if (!answer.ok) {
      if (isMissing(answer)) return undefined
      throw refused("GET", path, answer)
    }
    const row = checked(answer.data)
    if (!row) throw unreadable("answered GET /v1/products/<id> without a product")
    await write(row, answer.at ?? new Date(now()))
    return row
  }

  const listed = Object.keys(names.products)
  const warned = new Set<string>()
  function checked(data: unknown) {
    const row = rowOf(data)
    if (row?.external_id && listed.includes(row.external_id) && isObject(data) && Array.isArray(data.prices)) {
      const per = perOf(data.prices)
      if (per !== names.products[row.external_id]!.per && !warned.has(row.external_id)) {
        warned.add(row.external_id)
        useLogger()
          .child({ name: "polar" })
          .warn(diagnostic(HAMUR_W7232, { product: row.external_id }))
      }
    }
    return row
  }

  return {
    async getProducts() {
      let rows = await currentProducts()
      // Recurring products copied before the migration have no count. Only Polar knows their price period.
      const current = (name: string) => {
        const row = rows.get(name)
        return row?.pricing === null || (row?.billing_interval && row.interval_count === null) ? undefined : row
      }
      const missing = listed.filter((name) => !current(name))
      if (missing.length) {
        await fill(missing)
        rows = await currentProducts()
      }
      return listed.flatMap((name) => {
        const row = current(name)
        if (!row) throw new DiagnosticError(HAMUR_E7217, { server, product: JSON.stringify(name) })
        if (row.on_sale === -1) return []
        const { title, description, billing_interval: interval, trial_days: trialDays, amount, currency } = row
        const intervalCount = row.interval_count
        const price = amount === null || currency === null ? null : { amount: Number(amount), currency }
        const pricing: Pricing = JSON.parse(row.pricing!)
        return {
          name: name as ProductName,
          title,
          description,
          interval,
          intervalCount,
          trialDays,
          ...pricing,
          price: pricing.tiering && pricing.prices.length === 1 ? pricing.prices[0]! : price,
        }
      })
    },

    async externalIdOf(polarId) {
      const row = await database().first<
        Pick<Row, "external_id">
      >`select external_id from polar_products where server = ${server} and polar_id = ${polarId}`
      return (row ?? (await read(polarId)))?.external_id ?? null
    },

    async store(data, asOf) {
      const row = checked(data)
      if (!row) return false
      await write(row, asOf)
      return true
    },

    async refresh(polarId) {
      await read(polarId)
    },

    async refreshAll() {
      const held = await currentProducts()
      const found = await fill(listed)
      for (const name of listed) {
        const row = held.get(name)
        if (row && !found.has(row.polar_id)) await read(row.polar_id)
      }
    },
  }
}
