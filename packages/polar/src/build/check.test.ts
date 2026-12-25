import { afterEach, beforeEach, expect, test } from "bun:test"
import { fakeApp, ORIGIN, PRODUCTS, type FakeApp } from "../../test/fake-app.ts"
import { callPolar, type PolarCall } from "../server/request.ts"
import { checkPolar, type Difference } from "./check.ts"

const WEBHOOK = `${ORIGIN}/_hamur/polar/webhook`

let app: FakeApp
let methods: string[]
beforeEach(async () => {
  app = await fakeApp()
  methods = []
})
afterEach(() => app.close())

type Row = Record<string, any>
type Listed = Parameters<typeof checkPolar>[0]["products"]

/** Compares with the fake, whose rows of `path` `change` has changed first; `undefined` leaves one out. */
async function check(
  path = "",
  change: (row: Row) => Row | undefined = (row) => row,
  options: Partial<Parameters<typeof checkPolar>[0]> = {},
): Promise<Difference[]> {
  const answer = async (request: Request) => {
    methods.push(request.method)
    const response = await app.fake.answer(request)
    if (!response?.ok || new URL(request.url).pathname !== path) return response
    const body = (await response.json()) as { items: Row[] }
    return Response.json({ ...body, items: body.items.flatMap((row) => change(row) ?? []) }, response)
  }
  const call: PolarCall = (...args) => callPolar({ server: "fake", answer }, ...args)
  return checkPolar({
    server: "sandbox",
    call,
    products: PRODUCTS,
    meters: ["api-calls"],
    webhookUrl: WEBHOOK,
    ...options,
  })
}

const only =
  (name: string, change: (row: Row) => Row | undefined) =>
  (row: Row): Row | undefined =>
    row.external_id === name ? change(row) : row

/** The data that the last line of a fix sends. */
const dataOf = ({ fix }: Difference): Row => JSON.parse(/--data '(.*)'$/.exec(fix.at(-1)!)![1]!) as Row

test("a Polar that has all of the config has no difference, and only GET is sent", async () => {
  expect(await check()).toEqual([])
  expect(new Set(methods)).toEqual(new Set(["GET"]))
})

test("a product that Polar has not, or only in an earlier version, is named with the line that gives it its ID", async () => {
  const absent = {
    what: 'product "handbook" is not in Polar\'s sandbox',
    fix: [`polar products update <id> --data '{"external_id":"handbook"}'`],
  }
  expect(
    await check(
      "/v1/products/",
      only("handbook", () => undefined),
    ),
  ).toEqual([absent])
  expect(
    await check(
      "/v1/products/",
      only("handbook", (row) => ({ ...row, is_current: false })),
    ),
  ).toEqual([absent])
})

test("an archived product is named without a fix, though Polar lists it as live", async () => {
  const notices: string[] = []
  const found = await check(
    "/v1/products/",
    only("handbook", (row) => ({ ...row, is_archived: true })),
    { notice: (line) => notices.push(line) },
  )
  expect(found).toEqual([])
  expect(notices).toEqual([`product "handbook" is archived in Polar's sandbox and not on sale`])
})

test("another interval is named with the value for the config", async () => {
  const found = async (name: string, interval: string | null) =>
    check(
      "/v1/products/",
      only(name, (row) => ({ ...row, recurring_interval: interval })),
    )
  expect(await found("pro-monthly", "year")).toEqual([
    {
      what: 'product "pro-monthly" is sold for each year in Polar, and polar.products says interval: "month"',
      fix: ['set interval: "year" in polar.products["pro-monthly"]: Polar does not change the interval of a product'],
    },
  ])
  expect((await found("pro-monthly", null))[0]!.fix[0]).toStartWith(
    'take interval out of polar.products["pro-monthly"]',
  )
  expect((await found("handbook", "month"))[0]!.what).toBe(
    'product "handbook" is sold for each month in Polar, and polar.products has no interval',
  )
})

test("another count of intervals is named with the values for the config", async () => {
  const found = async (name: string, count: number, options = {}) =>
    check(
      "/v1/products/",
      only(name, (row) => ({ ...row, recurring_interval: "month", recurring_interval_count: count })),
      options,
    )
  expect(await found("pro-monthly", 3)).toEqual([
    {
      what: 'product "pro-monthly" is sold for each 3 months in Polar, and polar.products says interval: "month"',
      fix: [
        'set interval: "month", intervalCount: 3 in polar.products["pro-monthly"]: Polar does not change the interval of a product',
      ],
    },
  ])
  expect((await found("handbook", 3))[0]!.fix[0]).toStartWith(
    'set interval: "month", intervalCount: 3 in polar.products["handbook"]',
  )
  const quarterly = { products: { ...PRODUCTS, "pro-monthly": { ...PRODUCTS["pro-monthly"]!, intervalCount: 3 } } }
  expect(await found("pro-monthly", 3, quarterly)).toEqual([])
  expect(await found("pro-monthly", 1, quarterly)).toEqual([
    {
      what: 'product "pro-monthly" is sold for each month in Polar, and polar.products says interval: "month", intervalCount: 3',
      fix: [
        'set interval: "month", intervalCount: 1 in polar.products["pro-monthly"]: Polar does not change the interval of a product',
      ],
    },
  ])
})

test("a benefit that a product does not give is named, and the line keeps those it has", async () => {
  const ids = new Map<string, string>()
  const found = await check(
    "/v1/products/",
    only("team-monthly", (row) => {
      for (const benefit of row.benefits) ids.set(benefit.external_id, benefit.id)
      return { ...row, benefits: row.benefits.filter((benefit: Row) => benefit.external_id === "pro") }
    }),
  )
  expect(found).toHaveLength(1)
  expect(found[0]!.what).toBe('product "team-monthly" does not give "team" in Polar\'s sandbox')
  expect(found[0]!.fix).toHaveLength(1)
  expect(found[0]!.fix[0]).toStartWith("polar products update_benefits ")
  expect(dataOf(found[0]!)).toEqual({ benefits: [ids.get("pro"), ids.get("team")] })
})

test("a product may give more than the config names", async () => {
  const products: Listed = { ...PRODUCTS, "team-monthly": { interval: "month", benefits: ["team"] } }
  expect(await check("", undefined, { products })).toEqual([])
})

test("a benefit that Polar has not is made first, once for all products", async () => {
  const without = (row: Row) => ({ ...row, benefits: [] })
  await app.close()
  app = await fakeApp({
    products: { "pro-monthly": { interval: "month", benefits: [] }, "pro-yearly": { interval: "year", benefits: [] } },
  })
  const products: Listed = {
    "pro-monthly": { interval: "month", benefits: ["pro"] },
    "pro-yearly": { interval: "year", benefits: ["pro"] },
  }
  const found = await check("/v1/products/", without, { products })
  expect(found.map(({ fix }) => fix.length)).toEqual([2, 1])
  expect(found[0]!.fix[0]).toBe(
    `polar benefits create --data '{"type":"feature_flag","description":"pro","external_id":"pro","properties":{}}'`,
  )
  expect(dataOf(found[1]!)).toEqual({ benefits: ["<id of pro>"] })
})

test("a meter that Polar has not, or that counts something else, is named with the line that corrects it", async () => {
  const path = "/v1/meters/"
  const filter = { conjunction: "and", clauses: [{ property: "name", operator: "eq", value: "api-calls" }] }
  const aggregation = { func: "sum", property: "amount" }
  const [absent] = await check(path, () => undefined)
  expect(absent!.what).toBe('meter "api-calls" is not in Polar\'s sandbox')
  expect(dataOf(absent!)).toEqual({ name: "api-calls", external_id: "api-calls", filter, aggregation })
  const wrong = async (fields: Row) => {
    const found = await check(path, (row) => ({ ...row, ...fields }))
    return found.map((difference) => [difference.what, dataOf(difference)])
  }
  const clause = (property: string, operator: string, value: unknown) => ({ property, operator, value })
  const having = (conjunction: string, ...clauses: unknown[]) => ({ filter: { conjunction, clauses } })
  const refiltered = [['meter "api-calls" does not filter on name eq "api-calls" in Polar\'s sandbox', { filter }]]
  expect(await wrong(having("and", clause("name", "eq", "other")))).toEqual(refiltered)
  expect(await wrong(having("and"))).toEqual(refiltered)
  expect(await wrong(having("or", clause("name", "eq", "api-calls"), clause("amount", "gt", 0)))).toEqual(refiltered)
  const either = having("or", clause("name", "eq", "api-calls"), clause("name", "eq", "other"))
  expect(await wrong(either)).toEqual(refiltered)
  expect(await wrong(having("and", either.filter, clause("amount", "gt", 0)))).toEqual(refiltered)
  expect(await wrong(having("or", clause("name", "eq", "api-calls"), clause("name", "like", "other%")))).toEqual(
    refiltered,
  )
  expect(await wrong(having("and", clause("name", "eq", "api-calls"), clause("model", "eq", "x")))).toEqual(refiltered)
  expect(await wrong(having("and", having("or", clause("name", "eq", "api-calls")).filter))).toEqual([])
  expect(await wrong({ aggregation: { func: "count" } })).toEqual([])
  expect(await wrong({ aggregation: { func: "sum", property: "tokens" } })).toEqual([
    ['meter "api-calls" neither counts nor sums amount in Polar\'s sandbox', { aggregation }],
  ])
  expect(await wrong({ archived_at: "2027-01-01T00:00:00Z" })).toEqual([
    ['meter "api-calls" is archived in Polar\'s sandbox', { is_archived: false }],
  ])
})

test("a webhook endpoint that is missing, off, or sends something else is named with the line that corrects it", async () => {
  const path = "/v1/webhooks/endpoints"
  const [absent] = await check(path, (row) => ({ ...row, url: "https://other.example/_hamur/polar/webhook" }))
  expect(absent!.what).toBe(`no webhook endpoint of Polar's sandbox sends to ${WEBHOOK}`)
  expect(absent!.fix[0]).toStartWith("polar webhooks create_webhook_endpoint --data '")
  expect(absent!.fix[0]).toContain(
    `"url":"${WEBHOOK}","format":"raw","api_version":"2027-01","events":["customer.state_changed",`,
  )
  expect(absent!.fix[1]).toBe("then put its secret in the variable of polar.webhookSecret")
  const wrong = async (fields: Row) => {
    const found = await check(path, (row) => ({ ...row, ...fields }))
    return found.map((difference) => [difference.what, dataOf(difference)])
  }
  expect(await wrong({ enabled: false })).toEqual([[`the webhook endpoint ${WEBHOOK} is off`, { enabled: true }]])
  expect(await wrong({ format: "slack" })).toEqual([
    [`the webhook endpoint ${WEBHOOK} has the format "slack"`, { format: "raw" }],
  ])
  expect(await wrong({ api_version: "2026-10" })).toEqual([
    [`the webhook endpoint ${WEBHOOK} sends API version "2026-10" and not "2027-01"`, { api_version: "2027-01" }],
  ])
  const events = [
    "dispute.created",
    "dispute.updated",
    "customer.state_changed",
    "order.paid",
    "product.created",
    "product.updated",
    "benefit.created",
  ]
  expect(await wrong({ events })).toEqual([
    [
      `the webhook endpoint ${WEBHOOK} does not send customer.deleted, order.refunded`,
      { events: [...events, "customer.deleted", "order.refunded"] },
    ],
  ])
})

test("without an address for webhooks no endpoint is asked for", async () => {
  expect(await check("/v1/webhooks/endpoints", () => undefined, { webhookUrl: undefined })).toEqual([])
})

test("a list of more than one page is read to its end", async () => {
  const names = Array.from({ length: 130 }, (_, at) => `p${at}`)
  await app.close()
  app = await fakeApp({ products: Object.fromEntries(names.map((name) => [name, { benefits: [] }])) })
  const products = Object.fromEntries([...names, "gone"].map((name) => [name, { benefits: [] }]))
  const found = await check("", undefined, { products })
  expect(found.map(({ what }) => what)).toEqual(['product "gone" is not in Polar\'s sandbox'])
})

test("a token without one scope is told so, and the rest is still compared", async () => {
  const answer = async (request: Request) =>
    new URL(request.url).pathname === "/v1/meters/"
      ? new Response(JSON.stringify({ error: "insufficient_scope" }), {
          status: 403,
          headers: { "www-authenticate": 'Bearer error="insufficient_scope", scope="meters:read"' },
        })
      : app.fake.answer(request)
  const found = await checkPolar({
    server: "sandbox",
    call: (...args) => callPolar({ server: "fake", answer }, ...args),
    products: { ...PRODUCTS, gone: { benefits: [] } },
    meters: ["api-calls"],
    webhookUrl: WEBHOOK,
  })
  expect(found.map(({ what }) => what)).toEqual([
    'product "gone" is not in Polar\'s sandbox',
    "Polar refused GET /v1/meters/ (403): the access token has no scope meters:read",
  ])
})

test("polar check names a seat price that the config treats as flat", async () => {
  expect(
    await check(
      "/v1/products/",
      only("handbook", (row) => ({ ...row, prices: [{ amount_type: "seat_based" }] })),
    ),
  ).toContainEqual({
    what: 'the price type of "handbook" disagrees with polar.products',
    fix: ['set per: "seat" in polar.products["handbook"]'],
  })
})
