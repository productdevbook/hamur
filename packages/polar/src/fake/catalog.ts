import type { PolarInterval, PolarProduct } from "../types.ts"

export const PRICE = 1000
export const CURRENCY = "usd"

/** A UUID that is the same for one name in every run, so what is made out of the config needs no place in the file. */
export function idOf(name: string): string {
  let hex = ""
  for (const seed of [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b]) {
    let hash = seed
    for (let at = 0; at < name.length; at++) hash = Math.imul(hash ^ name.charCodeAt(at), 0x01000193)
    hex += (hash >>> 0).toString(16).padStart(8, "0")
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`
}

export const ORGANIZATION = idOf("organization")
const CATALOG = idOf("catalog")

/** `pro-monthly` as a person reads it. */
export function titleOf(name: string): string {
  const text = name.replace(/[-_.:]+/g, " ").trim() || name
  return text[0]!.toUpperCase() + text.slice(1)
}

export interface CatalogOptions {
  products: Record<string, PolarProduct>
  meters: readonly string[]
}

/** A product of the config, or one that was sold before the config lost it. */
export interface CatalogProduct {
  per?: "seat" | "unit"
  name: string
  interval: PolarInterval | null
  intervalCount: number
  benefits: readonly string[]
  archived: boolean
}

export type Catalog = ReturnType<typeof createCatalog>

/** The products, benefits and meters of `polar.products` and `polar.meters` as Polar writes them, all made at `createdAt`. */
export function createCatalog({ products, meters }: CatalogOptions) {
  const dates = (createdAt: string) => ({ created_at: createdAt, modified_at: null })

  const sold = (name: string): CatalogProduct | undefined => {
    if (!Object.hasOwn(products, name)) return undefined
    const { benefits, interval, intervalCount = 1 } = products[name]!
    return { name, per: products[name]!.per, interval: interval ?? null, intervalCount, benefits, archived: false }
  }

  const base = ({ name, interval, intervalCount, archived }: CatalogProduct, createdAt: string) => ({
    id: idOf(`product:${name}`),
    ...dates(createdAt),
    trial_interval: null,
    trial_interval_count: null,
    name: titleOf(name),
    description: null,
    visibility: "public",
    recurring_interval: interval,
    recurring_interval_count: interval && intervalCount,
    meter_interval: null,
    meter_interval_count: null,
    is_recurring: interval !== null,
    is_archived: archived,
    organization_id: ORGANIZATION,
    catalog_id: CATALOG,
    is_current: true,
  })

  const publicBenefit = (name: string, createdAt: string) => ({
    id: idOf(`benefit:${name}`),
    ...dates(createdAt),
    type: "feature_flag",
    description: titleOf(name),
    selectable: true,
    deletable: true,
    is_deleted: false,
    organization_id: ORGANIZATION,
  })

  const benefit = (name: string, createdAt: string) => ({
    ...publicBenefit(name, createdAt),
    external_id: name,
    metadata: {},
    visibility: "public",
    catalog_id: CATALOG,
    is_current: true,
    properties: {},
    visibility_configurable: true,
  })

  const price = (name: string, createdAt: string) => ({
    ...dates(createdAt),
    id: idOf(`price:${name}`),
    source: "catalog",
    ...(sold(name)?.per
      ? {
          amount_type: sold(name)?.per === "seat" ? "seat_based" : "unit_based",
          minimum_units: 1,
          maximum_units: 300,
          tiers: { type: "volume", tiers: [{ bound: null, unit_amount: String(PRICE) }] },
        }
      : { amount_type: "fixed", price_amount: PRICE }),
    price_currency: CURRENCY,
    tax_behavior: null,
    is_archived: false,
    product_id: idOf(`product:${name}`),
  })

  return {
    names: Object.keys(products),
    meters,
    sold,
    /** The product a subscription or an order has, also once the config lists it no longer. */
    held: (name: string, period?: { interval?: PolarInterval; intervalCount?: number }): CatalogProduct =>
      sold(name) ?? {
        name,
        interval: period?.interval ?? null,
        intervalCount: period?.intervalCount ?? 1,
        benefits: [],
        archived: true,
      },
    price,
    benefit,
    orderProduct: (product: CatalogProduct, createdAt: string) => ({ metadata: {}, ...base(product, createdAt) }),
    checkoutProduct: (product: CatalogProduct, createdAt: string) => ({
      ...base(product, createdAt),
      prices: [price(product.name, createdAt)],
      benefits: product.benefits.map((name) => publicBenefit(name, createdAt)),
      medias: [],
    }),
    product: (product: CatalogProduct, createdAt: string) => ({
      ...base(product, createdAt),
      trial_payment_setup_required: false,
      external_id: product.name,
      metadata: {},
      is_deletable: false,
      prices: [price(product.name, createdAt)],
      benefits: product.benefits.map((name) => benefit(name, createdAt)),
      medias: [],
      attached_custom_fields: [],
    }),
    meter: (name: string, createdAt: string) => ({
      external_id: name,
      metadata: {},
      ...dates(createdAt),
      id: idOf(`meter:${name}`),
      name: titleOf(name),
      unit: "scalar",
      filter: { conjunction: "and", clauses: [{ property: "name", operator: "eq", value: name }] },
      aggregation: { func: "sum", property: "amount" },
      organization_id: ORGANIZATION,
      archived_at: null,
      catalog_id: CATALOG,
      is_current: true,
    }),
  }
}
