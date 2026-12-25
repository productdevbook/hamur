import { DiagnosticError } from "hamur/kit"
import type { ResolvedPolarOptions } from "../options.ts"
import type { PolarProduct } from "../types.ts"
import { POLAR_FIELDS, POLAR_VERSION } from "../polar-fields.ts"
import { refused, unreadable, type PolarCall } from "../server/request.ts"
import { fieldsOf, isObject, orNull, readable, text } from "../server/state.ts"
import { HAMUR_E7215 } from "../diagnostics/HAMUR_E7215.ts"

/** Something that Polar has otherwise than the config says, and the lines that end it. */
export interface Difference {
  what: string
  fix: string[]
}

export interface CheckOptions extends Pick<ResolvedPolarOptions, "products" | "meters"> {
  server: string
  notice?(line: string): void
  call: PolarCall
  /** The address of the app's webhook step; `undefined` where Polar cannot reach the app. */
  webhookUrl: string | undefined
}

type Row = Record<string, unknown>

const PAGE = 100
const EVENTS = POLAR_FIELDS.values.WebhookEventType
/** What `trackUsage` sends the units under. */
const AMOUNT = "amount"

const shown = (value: unknown): string => JSON.stringify(value)

/** A line of Polar's own command, for a POSIX shell. */
const command = (words: string, data: Row): string =>
  `polar ${words} --data '${JSON.stringify(data).replaceAll("'", String.raw`'\''`)}'`

/** Polar's own ID of a row, and the app's. */
interface Ids {
  id: string
  external: string | null
}

const idsOf = (row: Row): Ids => ({ id: text(row.id), external: orNull(row.external_id, text) })

/** `read` of an answer that has to be as Polar's schema says. */
function sure<T>(path: string, read: () => T): T {
  const value = readable(() => ({ value: read() }))
  if (!value) throw unreadable(`answered GET ${path} with something else than it lists`)
  return value.value
}

type Property = (name: string) => unknown

function holds(value: unknown, operator: unknown, wanted: unknown): boolean {
  if (operator === "eq") return value === wanted
  if (operator === "ne") return value !== wanted
  if (operator === "like") return typeof value === "string" && value.includes(String(wanted).replaceAll("%", ""))
  if (operator === "not_like") return !holds(value, "like", wanted)
  if (typeof value !== "number" || typeof wanted !== "number") return false
  if (operator === "gt") return value > wanted
  if (operator === "gte") return value >= wanted
  return operator === "lt" ? value < wanted : value <= wanted
}

/** Whether a meter with this filter counts an event with these properties. */
function counts(filter: unknown, property: Property): boolean {
  if (!isObject(filter)) return false
  if (!Array.isArray(filter.clauses)) return holds(property(String(filter.property)), filter.operator, filter.value)
  const all = filter.clauses.map((clause) => counts(clause, property))
  return filter.conjunction === "or" ? all.some(Boolean) : all.every(Boolean)
}

/** The names that the clauses of a filter speak of. */
function namesIn(filter: unknown): string[] {
  if (!isObject(filter)) return []
  if (Array.isArray(filter.clauses)) return filter.clauses.flatMap(namesIn)
  return filter.property === "name" ? [String(filter.value).replaceAll("%", "")] : []
}

/** Whether the filter lets the usage of `meter` through and that of another meter not. */
function filtersOn(filter: unknown, meter: string): boolean {
  const usage =
    (name: string): Property =>
    (property) =>
      property === "name" ? name : property === AMOUNT ? 1 : undefined
  const others = [`${meter} of another app`, ...namesIn(filter)].filter((name) => name !== meter)
  return counts(filter, usage(meter)) && !others.some((name) => counts(filter, usage(name)))
}

const adds = (aggregation: unknown): boolean =>
  isObject(aggregation) &&
  (aggregation.func === "count" || (aggregation.func === "sum" && aggregation.property === AMOUNT))

/** What Polar has otherwise than the config says. It only reads. */
export async function checkPolar({
  server,
  call,
  products,
  meters,
  webhookUrl,
  notice,
}: CheckOptions): Promise<Difference[]> {
  async function listOf(path: string, query: Record<string, string[] | string> = {}): Promise<Row[]> {
    const found: Row[] = []
    for (let page = 1; ; page++) {
      const answer = await call("GET", path, { query: { ...query, page, limit: PAGE } })
      if (!answer.ok) throw refused("GET", path, answer)
      const items: unknown = isObject(answer.data) ? answer.data.items : undefined
      if (!Array.isArray(items)) throw unreadable(`answered GET ${path} without a list`)
      found.push(...sure(path, () => items.map(fieldsOf)))
      if (items.length < PAGE) return found
    }
  }

  /** The rows with these external IDs; in several requests, since an address has a longest length. */
  async function named(path: string, names: string[], query: Record<string, string> = {}): Promise<Row[]> {
    const found: Row[] = []
    for (let from = 0; from < names.length; from += PAGE)
      found.push(...(await listOf(path, { ...query, external_id: names.slice(from, from + PAGE) })))
    return found
  }

  /** Polar's IDs of the benefits `names`; none for a token that may not read them, whose holder then looks them up. */
  async function benefitIds(names: string[]): Promise<Map<string | null, string> | undefined> {
    const path = "/v1/benefits/"
    try {
      const rows = await named(path, names)
      return sure(path, () => new Map(rows.map((row) => [orNull(row.external_id, text), text(row.id)])))
    } catch (error) {
      if (error instanceof DiagnosticError && error.code === HAMUR_E7215.code) return undefined
      throw error
    }
  }

  function intervalOf(name: string, product: PolarProduct, found: string | null, count: number): Difference[] {
    const { interval, intervalCount = 1 } = product
    if ((interval ?? null) === found && (found === null || intervalCount === count)) return []
    const keys = (of: string, every: number) =>
      `interval: ${shown(of)}${every === 1 && intervalCount === 1 ? "" : `, intervalCount: ${every}`}`
    const sold = found === null ? "once" : `for each ${count === 1 ? found : `${count} ${found}s`}`
    const says = interval === undefined ? "has no interval" : `says ${keys(interval, intervalCount)}`
    const change =
      found === null
        ? `take interval${product.intervalCount === undefined ? "" : " and intervalCount"} out of`
        : `set ${keys(found, count)} in`
    return [
      {
        what: `product ${shown(name)} is sold ${sold} in Polar, and polar.products ${says}`,
        fix: [`${change} polar.products[${shown(name)}]: Polar does not change the interval of a product`],
      },
    ]
  }

  async function checkProducts(): Promise<Difference[]> {
    const path = "/v1/products/"
    const names = Object.keys(products)
    const rows = await named(path, names, { catalog_status: "live" })
    const found = sure(path, () =>
      rows.map((row) => ({
        ...idsOf(row),
        current: row.is_current === true,
        // Polar counts what is archived as live too.
        archived: row.is_archived === true,
        interval: orNull(row.recurring_interval, text),
        seat:
          Array.isArray(row.prices) &&
          row.prices.some((price) => price.amount_type === "seat_based" && !price.is_archived),
        count: typeof row.recurring_interval_count === "number" ? row.recurring_interval_count : 1,
        benefits: (Array.isArray(row.benefits) ? row.benefits : []).map((benefit) => idsOf(fieldsOf(benefit))),
      })),
    )
    const differences: Difference[] = []
    const lacking: Array<{ name: string; id: string; held: Ids[]; missing: string[] }> = []
    for (const name of names) {
      const own = found.filter(({ external, current }) => external === name && current)
      const product = own.find(({ archived }) => !archived) ?? own[0]
      if (!product) {
        differences.push({
          what: `product ${shown(name)} is not in Polar's ${server}`,
          fix: [command("products update <id>", { external_id: name })],
        })
        continue
      }
      const { id, archived, interval, count, benefits: held } = product
      if (archived) notice?.(`product ${shown(name)} is archived in Polar's ${server} and not on sale`)
      const { benefits } = products[name]!
      if (product.seat !== (products[name]!.per === "seat"))
        differences.push({
          what: `the seat price of ${shown(name)} disagrees with polar.products`,
          fix: [`${product.seat ? 'set per: "seat" in' : "remove per from"} polar.products[${shown(name)}]`],
        })
      differences.push(...intervalOf(name, products[name]!, interval, count))
      const missing = [...new Set(benefits)].filter((benefit) => !held.some(({ external }) => external === benefit))
      if (missing.length) lacking.push({ name, id, held, missing })
    }
    if (!lacking.length) return differences
    const known = await benefitIds([...new Set(lacking.flatMap(({ missing }) => missing))])
    const created = new Set<string>()
    for (const { name, id, held, missing } of lacking) {
      const fix: string[] = []
      for (const benefit of missing) {
        if (!known || known.has(benefit) || created.has(benefit)) continue
        created.add(benefit)
        fix.push(
          command("benefits create", {
            type: "feature_flag",
            description: benefit.length < 3 ? `Benefit ${benefit}` : benefit.slice(0, 42),
            external_id: benefit,
            properties: {},
          }),
        )
      }
      // The command sets the whole list, so it names what the product has too.
      const ids = [
        ...held.map((benefit) => benefit.id),
        ...missing.map((benefit) => known?.get(benefit) ?? `<id of ${benefit}>`),
      ]
      fix.push(command(`products update_benefits ${id}`, { benefits: ids }))
      const list = missing.map(shown).join(", ")
      differences.push({ what: `product ${shown(name)} does not give ${list} in Polar's ${server}`, fix })
    }
    return differences
  }

  async function checkMeters(): Promise<Difference[]> {
    if (!meters.length) return []
    const path = "/v1/meters/"
    const rows = await named(path, meters, { catalog_status: "live" })
    return meters.flatMap((name): Difference[] => {
      const filter = { conjunction: "and", clauses: [{ property: "name", operator: "eq", value: name }] }
      const aggregation = { func: "sum", property: AMOUNT }
      const own = rows.filter((row) => row.external_id === name)
      const meter = own.find((row) => row.archived_at == null) ?? own[0]
      if (!meter)
        return [
          {
            what: `meter ${shown(name)} is not in Polar's ${server}`,
            fix: [
              command("meters create", {
                name: name.length < 3 ? `Meter ${name}` : name.slice(0, 128),
                external_id: name,
                filter,
                aggregation,
              }),
            ],
          },
        ]
      const id = sure(path, () => text(meter.id))
      const wrong = {
        ...(meter.archived_at == null ? {} : { is_archived: false }),
        ...(filtersOn(meter.filter, name) ? {} : { filter }),
        ...(adds(meter.aggregation) ? {} : { aggregation }),
      }
      const problems = [
        ...("is_archived" in wrong ? ["is archived"] : []),
        ...("filter" in wrong ? [`does not filter on name eq ${shown(name)}`] : []),
        ...("aggregation" in wrong ? [`neither counts nor sums ${AMOUNT}`] : []),
      ]
      if (!problems.length) return []
      return [
        {
          what: `meter ${shown(name)} ${problems.join(" and ")} in Polar's ${server}`,
          fix: [command(`meters update ${id}`, wrong)],
        },
      ]
    })
  }

  async function checkEndpoint(): Promise<Difference[]> {
    if (webhookUrl === undefined) return []
    const path = "/v1/webhooks/endpoints"
    const own = (await listOf(path)).filter(
      ({ url }) => typeof url === "string" && URL.canParse(url) && new URL(url).href === new URL(webhookUrl).href,
    )
    const found = own.map((endpoint) => {
      const events: unknown[] = Array.isArray(endpoint.events) ? endpoint.events : []
      const missing = EVENTS.filter((event) => !events.includes(event))
      const wrong = {
        ...(endpoint.enabled === true ? {} : { enabled: true }),
        ...(endpoint.format === "raw" ? {} : { format: "raw" }),
        ...(endpoint.api_version === POLAR_VERSION ? {} : { api_version: POLAR_VERSION }),
        ...(missing.length ? { events: [...events, ...missing] } : {}),
      }
      return { endpoint, missing, wrong }
    })
    if (!found.length)
      return [
        {
          what: `no webhook endpoint of Polar's ${server} sends to ${webhookUrl}`,
          fix: [
            command("webhooks create_webhook_endpoint", {
              url: webhookUrl,
              format: "raw",
              api_version: POLAR_VERSION,
              events: EVENTS,
            }),
            "then put its secret in the variable of polar.webhookSecret",
          ],
        },
      ]
    if (found.some(({ wrong }) => !Object.keys(wrong).length)) return []
    const { endpoint, missing, wrong } = found[0]!
    const problems = [
      ...("enabled" in wrong ? ["is off"] : []),
      ...("format" in wrong ? [`has the format ${shown(endpoint.format)}`] : []),
      ...("api_version" in wrong
        ? [`sends API version ${shown(endpoint.api_version)} and not ${shown(POLAR_VERSION)}`]
        : []),
      ...(missing.length ? [`does not send ${missing.join(", ")}`] : []),
    ]
    return [
      {
        what: `the webhook endpoint ${webhookUrl} ${problems.join(", and ")}`,
        fix: [command(`webhooks update_webhook_endpoint ${sure(path, () => text(endpoint.id))}`, wrong)],
      },
    ]
  }

  const differences: Difference[] = []
  for (const check of [checkProducts, checkMeters, checkEndpoint]) {
    try {
      differences.push(...(await check()))
    } catch (error) {
      // A token without one scope can still compare the rest.
      if (!(error instanceof DiagnosticError && error.code === HAMUR_E7215.code)) throw error
      differences.push({ what: error.text, fix: ["add the scope to the access token in Polar's settings"] })
    }
  }
  return differences
}
