import { POLAR_FIELDS, POLAR_VERSION } from "../polar-fields.ts"
import { isObject } from "../server/state.ts"
import { isBillable, type Actions } from "./actions.ts"
import type { Bodies } from "./bodies.ts"
import { idOf, ORGANIZATION, type Catalog, type CatalogProduct } from "./catalog.ts"
import type { Change, FakeCustomer, FakeData, FakeStore } from "./data.ts"

interface Call {
  session?: string
  change: Change
  /** The segment of the path in the place of `{id}` or `{external_id}`. */
  key: string
  memberId: string
  query: URLSearchParams
  body: Record<string, unknown>
}

interface Answer {
  status: number
  body?: unknown
}

interface Issue {
  type: string
  loc: Array<string | number>
  msg: string
  input: unknown
  ctx?: Record<string, unknown>
}

const HOUR = 3_600_000
const LONGEST_PAGE = 100
/** How far the clock of who sends usage may be ahead. */
const AHEAD = 5000

/** Polar's no, thrown by an operation before it changes anything. */
class Refusal extends Error {
  readonly answer: Answer

  constructor(status: number, error: string, detail: unknown) {
    super(error)
    this.answer = { status, body: { error, detail } }
  }
}

/** Thrown for a field or a filter the fake does not know: an answer that left it out would be a wrong one. */
class Unanswered extends Error {}

const notFound = () => new Refusal(404, "ResourceNotFound", "Not found")
/** A body, a query or a path that is not as the OpenAPI file says; the file leaves the `error` of a 422 out. */
const invalid = (...issues: Issue[]) => new Refusal(422, "RequestValidationError", issues)
/** A value of the right type that Polar does not take. */
const refused = (field: string | Array<string | number>, msg: string, input: unknown) =>
  new Refusal(422, "PolarRequestValidationError", [
    { type: "value_error", loc: ["body", ...(Array.isArray(field) ? field : [field])], msg, input },
  ])
const wrong = (field: string | Array<string | number>, msg: string, input: unknown, type = "value_error") =>
  invalid({ type, loc: ["body", ...(Array.isArray(field) ? field : [field])], msg, input })

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

/** What a call that is made to fail says; the statuses with a name are those of the operations. */
const FAILURES: Record<number, string> = {
  401: "invalid_token",
  402: "PaymentFailed",
  403: "HostedPortalUnavailable",
  409: "SubscriptionLocked",
  429: "RateLimitExceeded",
}

function known(body: Record<string, unknown>, fields: readonly string[]): void {
  for (const field of Object.keys(body)) if (!fields.includes(field)) throw new Unanswered()
}

/** The text of `field`, or `null` where Polar takes one that is left out. */
function text(body: Record<string, unknown>, field: string, kind: string[] = []): string | null {
  const value = body[field]
  if (value === undefined || value === null) return null
  if (typeof value !== "string") throw wrong([...kind, field], "Input should be a valid string", value, "string_type")
  return value
}

function email(body: Record<string, unknown>, field: string, kind: string[] = []): string | null {
  const value = text(body, field, kind)
  const problem = value === null ? undefined : emailProblem(value)
  if (!problem) return value
  const { msg, ctx } = problem
  throw invalid({ type: "value_error", loc: ["body", ...kind, field], msg, input: value, ...(ctx && { ctx }) })
}

/**
 * Domains without mail, and names nobody can register. `.test` is one of those too, and the fake takes it: the customers
 * that `fakePolar` makes have an address there.
 */
const NO_MAIL = /(?:^|\.)(?:example(?:\.(?:com|net|org))?|invalid|localhost)$/i

interface EmailProblem {
  msg: string
  reason?: string
  ctx?: Record<string, unknown>
}

/** Why Polar takes no customer with this address; it looks up whether the domain takes mail. */
export function emailProblem(value: string): EmailProblem | undefined {
  const domain = /^[^\s@]+@([^\s@]+)$/.exec(value)?.[1]
  const msg = "value is not a valid email address"
  if (domain === undefined) return { msg }
  if (!domain.includes(".")) {
    const reason = "The part after the @-sign is not valid. It should have a period."
    return { msg: `${msg}: ${reason}`, reason, ctx: { reason } }
  }
  if (domain.split(".").includes("")) return { msg }
  if (!NO_MAIL.test(domain)) return undefined
  const reason = `The domain name ${domain} does not accept email.`
  return { msg: `${value} is not a valid email address: ${reason}`, reason, ctx: { email: value, reason } }
}

function address(body: Record<string, unknown>, field: string, kind: string[] = []): string | null {
  const value = text(body, field, kind)
  if (value !== null && !(URL.canParse(value) && /^https?:$/.test(new URL(value).protocol)))
    throw wrong([...kind, field], "Input should be a valid URL", value, "url_parsing")
  return value
}

function metadata(body: Record<string, unknown>, field: string | Array<string | number> = "metadata") {
  const value = body.metadata
  if (value === undefined) return {}
  if (!isObject(value) || Array.isArray(value))
    throw wrong(field, "Input should be a valid dictionary", value, "dict_type")
  return value
}

function whole(query: URLSearchParams, name: string, otherwise: number): number {
  const value = query.get(name)
  if (value === null) return otherwise
  if (/^\d+$/.test(value) && Number(value) > 0) return Number(value)
  throw invalid({
    type: "greater_than",
    loc: ["query", name],
    msg: "Input should be greater than 0",
    input: value,
    ctx: { gt: 0 },
  })
}

type Filters<T> = Record<string, (row: T, values: string[]) => boolean>

/** One page of `rows`, after the filters the query names and in its order. */
function page<T extends object>(query: URLSearchParams, rows: T[], filters: Filters<T>, sorting: string): Answer {
  for (const name of new Set(query.keys())) {
    if (name === "page" || name === "limit" || name === "sorting") continue
    const filter = filters[name]
    if (!filter) throw new Unanswered()
    rows = rows.filter((row) => filter(row, query.getAll(name)))
  }
  const criteria = query.has("sorting") ? query.getAll("sorting") : [sorting]
  for (const criterion of criteria.toReversed()) {
    const down = criterion.startsWith("-")
    const field = (row: T) => String((row as Record<string, unknown>)[criterion.slice(down ? 1 : 0)])
    const order = down ? -1 : 1
    rows = rows.toSorted((a, b) => (field(a) === field(b) ? 0 : field(a) < field(b) ? -order : order))
  }
  const limit = Math.min(LONGEST_PAGE, whole(query, "limit", 10))
  const start = (whole(query, "page", 1) - 1) * limit
  return {
    status: 200,
    body: {
      items: rows.slice(start, start + limit),
      pagination: { total_count: rows.length, max_page: Math.ceil(rows.length / limit) },
    },
  }
}

/** Polar counts what is archived as live too. */
const onSale = (_row: unknown, values: string[]) => values.includes("live")

export interface ApiOptions {
  store: FakeStore
  catalog: Catalog
  bodies: Bodies
  actions: Actions
  /** The address of the app's webhook step. */
  webhookUrl(): string
  now(): number
}

/** Polar's API over the data of the store: the calls that `POLAR_FIELDS` lists, each answered as version 2027-01 does. */
function quantityOf(product: CatalogProduct | undefined, body: Record<string, unknown>, plan = false) {
  if (!product?.per) {
    if (body.seats !== undefined || body.units !== undefined) throw new Unanswered()
    return
  }
  const field = product.per === "seat" ? "seats" : "units"
  const value = body[field] ?? 1
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 300) {
    if (plan)
      throw new Refusal(
        422,
        (Number(value) > 300 ? "AboveMaximum" : "BelowMinimum") + (field === "seats" ? "Seats" : "Units"),
        "Outside price range",
      )
    throw refused(field, "Outside price range", value)
  }
  return value
}
export function createApi({ store, catalog, bodies, actions, webhookUrl, now }: ApiOptions) {
  const byExternalId = ({ data }: Change, id: string) =>
    data.customers.find((customer) => customer.externalId === id && customer.deletedAt === null)

  function customerWith(change: Change, id: string): FakeCustomer {
    const customer = byExternalId(change, id)
    if (!customer) throw notFound()
    return customer
  }

  function product(found: CatalogProduct | undefined, field: Array<string | number>, input: unknown): CatalogProduct {
    if (!found) throw refused(field, "Product does not exist.", input)
    if (found.archived) throw refused(field, "Product is archived.", input)
    return found
  }

  /** The products of the config, and those that were sold before the config lost them, which are archived. */
  function productsIn({ subscriptions, orders }: FakeData): CatalogProduct[] {
    const sold = [...subscriptions, ...orders].map((row) => row.product)
    const lost = [...new Set(sold)].filter((name) => !catalog.names.includes(name))
    return [
      ...catalog.names.map((name) => catalog.sold(name)!),
      ...lost.map((name) =>
        catalog.held(
          name,
          subscriptions.find((row) => row.product === name) ??
            orders.find((row) => row.product === name && row.period?.interval)?.period ??
            undefined,
        ),
      ),
    ]
  }

  /** The product with the app's ID, or with Polar's. */
  const productWith = (data: FakeData, by: "name" | "id", value: string) =>
    productsIn(data).find(({ name }) => (by === "name" ? name : idOf(`product:${name}`)) === value)

  /** The kind of checkout Polar takes a body for, which it names before each field that is wrong. */
  const kindOf = (body: Record<string, unknown>) => (body.external_products === undefined ? "products" : "external")

  /** The products a checkout is asked for, by the app's IDs or by Polar's. */
  function productsOf(data: FakeData, body: Record<string, unknown>): CatalogProduct[] {
    const kind = kindOf(body)
    const field = kind === "products" ? "products" : "external_products"
    const value = body[field]
    if (value === undefined) throw wrong(["products", "products"], "Field required", body, "missing")
    const place = [kind, field]
    if (!Array.isArray(value)) throw wrong(place, "Input should be a valid list", value, "list_type")
    if (value.length === 0)
      throw wrong(place, "List should have at least 1 item after validation, not 0", value, "too_short")
    return value.map((name: unknown, at) =>
      product(productWith(data, field === "products" ? "id" : "name", String(name)), [field, at], name),
    )
  }

  /** What is wrong with an event. Polar tries it as each of its two kinds, and answers what either misses. */
  function eventIssues(event: unknown, at: number): Issue[] {
    const issue = (kind: string, field: string, msg: string, input: unknown, type: string): Issue => ({
      type,
      loc: ["body", "events", at, kind, field],
      msg,
      input,
    })
    if (!isObject(event))
      return [
        { type: "dict_type", loc: ["body", "events", at], msg: "Input should be a valid dictionary", input: event },
      ]
    known(
      event,
      "customer_id" in event
        ? POLAR_FIELDS.schemas.EventCreateCustomer
        : POLAR_FIELDS.schemas.EventCreateExternalCustomer,
    )
    const { name, timestamp, metadata: about, external_customer_id: customer } = event
    const missing = (kind: string, field: string) => issue(kind, field, "Field required", event, "missing")
    const shared = (kind: string): Issue[] => {
      const found: Issue[] = []
      const time = timestamp === undefined ? now() : Date.parse(String(timestamp))
      if (Number.isNaN(time))
        found.push(issue(kind, "timestamp", "Input should be a valid datetime", timestamp, "datetime_parsing"))
      else if (time > now() + AHEAD)
        found.push(issue(kind, "timestamp", "Value error, Timestamp must be in the past.", timestamp, "value_error"))
      if (name === undefined) found.push(missing(kind, "name"))
      else if (typeof name !== "string")
        found.push(issue(kind, "name", "Input should be a valid string", name, "string_type"))
      if (about !== undefined && (!isObject(about) || Array.isArray(about)))
        found.push(issue(kind, "metadata", "Input should be a valid dictionary", about, "dict_type"))
      return found
    }
    if (typeof event.customer_id === "string") return shared("EventCreateCustomer")
    const external = shared("EventCreateExternalCustomer")
    if (customer === undefined) external.push(missing("EventCreateExternalCustomer", "external_customer_id"))
    else if (typeof customer !== "string")
      external.push(
        issue(
          "EventCreateExternalCustomer",
          "external_customer_id",
          "Input should be a valid string",
          customer,
          "string_type",
        ),
      )
    if (!external.length) return []
    return [...shared("EventCreateCustomer"), missing("EventCreateCustomer", "customer_id"), ...external]
  }

  function license(
    action: "read" | "activate" | "validate" | "deactivate",
    { change: { data, now }, key, body }: Call,
  ): Answer {
    if (action !== "read" && body.organization_id !== ORGANIZATION) throw notFound()
    const grant = data.grants.find(
      (g) => g.license && (action === "read" ? g.license.id === key : g.license.key === body.key),
    )
    const row = grant?.license
    const customer = data.customers.find((c) => c.id === grant?.customer)
    if (
      !row ||
      !grant ||
      !customer ||
      customer.deletedAt ||
      (body.external_benefit_id !== undefined && body.external_benefit_id !== grant.benefit)
    )
      throw notFound()
    const member = data.members.find(
      (m) => m.customer_id === customer.id && (grant.member ? m.id === grant.member : m.role === "owner"),
    )
    const device = (d: (typeof row.devices)[number]) => ({
      id: d.id,
      license_key_id: row.id,
      label: d.label,
      created_at: d.at,
      modified_at: null,
      meta: d.meta,
    })
    const details = () => ({
      id: row.id,
      created_at: grant.createdAt,
      modified_at: null,
      organization_id: ORGANIZATION,
      customer_id: customer.id,
      customer: bodies.customer(customer),
      member_id: member?.id ?? null,
      member: member ? { id: member.id, email: member.email, external_id: member.external_id } : null,
      benefit_id: idOf("benefit:" + grant.benefit),
      key: row.key,
      display_key: row.key.slice(-4),
      status: "granted",
      limit_activations: row.limit,
      usage: row.usage,
      limit_usage: row.allowed,
      validations: 0,
      last_validated_at: null,
      expires_at: null,
    })
    if (action === "read") return { status: 200, body: { ...details(), activations: row.devices.map(device) } }
    const conditions = isObject(body.conditions) ? body.conditions : {}
    const purchase = { subscription: null, order: null, subscription_id: null, order_id: null }
    if (
      body.activation_id !== undefined &&
      (typeof body.activation_id !== "string" ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.activation_id))
    )
      throw wrong("activation_id", "Input should be a valid UUID", body.activation_id, "uuid_parsing")
    if (action === "activate") {
      if (row.limit === null) throw new Refusal(403, "NotPermitted", "This key does not support activation")
      if (row.devices.length >= row.limit) throw new Refusal(403, "NotPermitted", "Activation limit reached")
      const item = {
        id: crypto.randomUUID(),
        label: String(body.label),
        at: now(),
        conditions,
        meta: isObject(body.meta) ? body.meta : {},
      }
      row.devices.push(item)
      return { status: 200, body: { ...device(item), license_key: { ...details(), ...purchase } } }
    }
    const active = row.devices.find((d) => d.id === String(body.activation_id).toLowerCase())
    if (action === "deactivate") {
      if (!active) throw notFound()
      row.devices.splice(row.devices.indexOf(active), 1)
      return { status: 204 }
    }
    if (
      (body.activation_id != null && !active) ||
      (active && Object.entries(active.conditions).some(([k, v]) => conditions[k] !== v))
    )
      throw notFound()
    const use = body.increment_usage ?? 0
    if (
      typeof use !== "number" ||
      !Number.isSafeInteger(use) ||
      use < 0 ||
      (row.allowed !== null && use > row.allowed - row.usage)
    )
      throw new Refusal(400, "BadRequest", "Usage limit exceeded")
    row.usage += use
    return { status: 200, body: { ...details(), ...purchase, activation: active ? device(active) : null } }
  }

  const operations: Record<keyof typeof POLAR_FIELDS.operations, (call: Call) => Answer> = {
    "POST /v1/checkouts/"({ change, body }) {
      known(body, [...POLAR_FIELDS.schemas.CheckoutProductsExternalCreate, "products"])
      const products = productsOf(change.data, body)
      const kind = [kindOf(body)]
      const externalCustomerId = text(body, "external_customer_id", kind)
      const customer = externalCustomerId === null ? undefined : byExternalId(change, externalCustomerId)
      if (body.discount_id !== undefined && body.discount_id !== null)
        throw refused("discount_id", "Discount does not exist.", body.discount_id)
      const createdAt = change.now()
      const id = crypto.randomUUID()
      const row = {
        id,
        secret: `polar_c_${crypto.randomUUID().replaceAll("-", "")}`,
        createdAt,
        expiresAt: new Date(Date.parse(createdAt) + 24 * HOUR).toISOString(),
        paid: false,
        confirming: 0,
        declined: false,
        quantity: quantityOf(products[0], body),
        products: products.map(({ name }) => name),
        customer: customer?.id ?? null,
        externalCustomerId,
        email: email(body, "customer_email", kind) ?? customer?.email ?? null,
        name: text(body, "customer_name", kind) ?? customer?.name ?? null,
        ip: text(body, "customer_ip_address", kind),
        successUrl: address(body, "success_url", kind)?.replaceAll("{CHECKOUT_ID}", id) ?? null,
        returnUrl: address(body, "return_url", kind),
        allowTrial: body.allow_trial !== false,
        metadata: metadata(body, [...kind, "metadata"]),
      }
      change.data.checkouts.push(row)
      return { status: 201, body: bodies.checkout(change.data, row, createdAt) }
    },

    "PATCH /v1/checkouts/{id}"({ change, key, body }) {
      known(body, ["seats", "units"])
      const row = change.data.checkouts.find((c) => c.id === key)
      if (!row) throw notFound()
      if (row.paid || row.expiresAt <= change.now()) throw new Refusal(409, "CheckoutNotOpen", "Not open")
      row.quantity = quantityOf(catalog.sold(row.products[0]!), body)
      return { status: 200, body: bodies.checkout(change.data, row, change.now()) }
    },
    "GET /v1/checkouts/{id}"({ change, key }) {
      const row = change.data.checkouts.find(({ id }) => id === key)
      if (!row) throw notFound()
      const body = bodies.checkout(change.data, row, change.now())
      if (row.confirming > 0) row.confirming--
      return { status: 200, body }
    },

    "GET /v1/customer-portal/downloadables/"({ change, query, session }) {
      const { data } = change
      const now = change.now()
      const current = data.sessions.find((row) => row.token === session && row.expiresAt > now)
      if (!current) throw new Refusal(401, "Unauthorized", "Session required")
      const owner = data.members.find((m) => m.customer_id === current.customer && m.role === "owner")?.id
      const benefits = new Set(
        data.grants
          .filter((g) => current.member && g.customer === current.customer && (g.member ?? owner) === current.member)
          .map((g) => g.benefit),
      )
      const rows = (data.files ?? [])
        .filter((file) => benefits.has(file.benefit))
        .map((file) => {
          if (!file.signed || file.signed.expires <= now)
            file.signed = { token: crypto.randomUUID(), expires: new Date(Date.parse(now) + 3600000).toISOString() }
          return {
            id: file.id,
            benefit_id: idOf("benefit:" + file.benefit),
            file: {
              id: file.id,
              name: file.name,
              mime_type: "text/plain",
              size: new TextEncoder().encode(file.text).length,
              checksum_sha256_hex: null,
              version: null,
              download: { url: bodies.download(file.signed.token), headers: {}, expires_at: file.signed.expires },
            },
          }
        })
      return page(query, rows, { benefit_id: (row, values) => values.includes(row.benefit_id) }, "id")
    },
    "POST /v1/customer-sessions/"({ change, body }) {
      known(body, POLAR_FIELDS.schemas.CustomerSessionCustomerExternalIDCreate)
      const id = text(body, "external_customer_id")
      if (id === null) throw wrong("external_customer_id", "Field required", body, "missing")
      const customer = byExternalId(change, id)
      if (!customer) throw refused("external_customer_id", "Customer does not exist.", id)
      const member = text(body, "member_id")
      if (member && !change.data.members.some((m) => m.id === member && m.customer_id === customer.id)) throw notFound()
      const row = actions.openSession(change, customer.id, address(body, "return_url"))
      if (member) row.member = member
      return { status: 201, body: bodies.session(change.data, row) }
    },

    "POST /v1/customers/"({ change, body }) {
      const kind = ["individual"]
      known(body, POLAR_FIELDS.schemas.CustomerIndividualCreate)
      const mail = email(body, "email", kind)
      if (mail === null) throw wrong([...kind, "email"], "Field required", body, "missing")
      const externalId = text(body, "external_id", kind)
      const name = text(body, "name", kind)
      const held = change.data.customers.filter(({ deletedAt }) => deletedAt === null)
      if (held.some((other) => other.email.toLowerCase() === mail.toLowerCase()))
        throw refused("email", "A customer with this email address already exists.", mail)
      if (externalId !== null && byExternalId(change, externalId))
        throw refused("external_id", "A customer with this external ID already exists.", externalId)
      const customer = actions.addCustomer(change, { externalId, email: mail, name })
      actions.sendState(change, customer)
      return { status: 201, body: bodies.customer(customer) }
    },

    "GET /v1/customers/"({ change: { data }, query }) {
      const billed = new Set(data.subscriptions.filter(isBillable).map(({ customer }) => customer))
      const rows = data.customers.filter(({ deletedAt }) => deletedAt === null).map(bodies.customer)
      return page(
        query,
        rows,
        {
          email: (row, [value]) => row.email.toLowerCase() === value!.toLowerCase(),
          active: (row, [value]) => billed.has(row.id) === (value === "true"),
        },
        "-created_at",
      )
    },

    "PATCH /v1/customers/{id}"({ change, key, body }) {
      const customer = change.data.customers.find(({ id, deletedAt }) => id === key && deletedAt === null)
      if (!customer) throw notFound()
      known(body, [...POLAR_FIELDS.schemas.CustomerUpdate, "name", "metadata"])
      const others = change.data.customers.filter((other) => other !== customer && other.deletedAt === null)
      const mail = email(body, "email")
      if (mail !== null && others.some((other) => other.email.toLowerCase() === mail.toLowerCase()))
        throw refused("email", "A customer with this email address already exists.", mail)
      const externalId = text(body, "external_id")
      if (body.external_id !== undefined && !externalId)
        throw wrong("external_id", "Input should be a valid string", null, "string_type")
      if (externalId !== null && externalId !== customer.externalId) {
        if (customer.externalId !== null)
          throw refused("external_id", "Customer external ID cannot be updated.", externalId)
        if (byExternalId(change, externalId))
          throw refused("external_id", "A customer with this external ID already exists.", externalId)
      }
      const name = body.name === undefined ? customer.name : text(body, "name")
      const kept = body.metadata === undefined ? customer.metadata : metadata(body)
      Object.assign(customer, {
        externalId: externalId ?? customer.externalId,
        email: mail ?? customer.email,
        name,
        metadata: kept,
      })
      actions.sendState(change, customer)
      return { status: 200, body: bodies.customer(customer) }
    },

    "GET /v1/customers/external/{external_id}"({ change, key }) {
      return { status: 200, body: bodies.customer(customerWith(change, key)) }
    },

    "GET /v1/customers/external/{external_id}/state"({ change, key }) {
      const customer = customerWith(change, key)
      const old = change.data.stale.find((stale) => stale.customer === customer.id && stale.reads > 0)
      if (!old) return { status: 200, body: bodies.state(change.data, customer) }
      old.reads--
      return { status: 200, body: old.state }
    },

    "DELETE /v1/customers/external/{external_id}"({ change, key, query }) {
      actions.remove(change, customerWith(change, key), query.get("anonymize") === "true")
      return { status: 204 }
    },

    "GET /v1/subscriptions/"({ change: { data }, query }) {
      const rows = data.subscriptions.map((row) => bodies.subscription(data, row))
      return page(
        query,
        rows,
        {
          external_customer_id: ({ customer }, values) => values.some((value) => value === customer.external_id),
          customer_id: (row, values) => values.includes(row.customer_id),
          product_id: (row, values) => values.includes(row.product_id),
          status: (row, values) => values.includes(row.status),
          active: (row, [value]) => row.status === (value === "true" ? "active" : "canceled"),
        },
        "-started_at",
      )
    },

    "PATCH /v1/subscriptions/{id}"({ change, key, body }) {
      const row = change.data.subscriptions.find(({ id }) => id === key)
      if (!row) throw notFound()
      const cancellation = body.revoke === true || body.cancel_at_period_end === true
      const extra = cancellation
        ? ["customer_cancellation_reason", "customer_cancellation_comment"]
        : body.pause_at_period_end === true
          ? ["resumes_at"]
          : []
      known(body, [
        "external_product_id",
        "product_id",
        "cancel_at_period_end",
        "revoke",
        "pending_update",
        "seats",
        "units",
        "pause_at_period_end",
        "resume",
        ...extra,
      ])
      if (Object.keys(body).filter((k) => !extra.includes(k)).length !== 1) throw new Unanswered()
      const customer = change.data.customers.find(({ id }) => id === row.customer)!
      const before = bodies.state(change.data, customer)
      const cancelled = () =>
        new Refusal(
          403,
          "AlreadyCanceledSubscription",
          "This subscription is already canceled or will be at the end of the period.",
        )
      if (body.revoke === true) {
        if (!isBillable(row)) throw cancelled()
        actions.cancelNow(change, row)
      } else if (body.cancel_at_period_end === true) {
        if (!isBillable(row) || row.endsAt !== null || row.status === "paused" || row.status === "trial_ended")
          throw cancelled()
        actions.cancelAtEnd(change, row)
      } else if (body.cancel_at_period_end === false) {
        if (row.endedAt !== null) throw new Refusal(410, "ResourceUnavailable", "Unavailable")
        if (!row.cancelAtPeriodEnd)
          throw new Refusal(
            409,
            "SubscriptionNotScheduledToCancel",
            "This subscription is not scheduled to be canceled, so it cannot be uncanceled.",
          )
        actions.resume(change, row)
      } else if (body.pause_at_period_end === true) {
        if (row.status !== "active" || row.cancelAtPeriodEnd || row.pauseAtPeriodEnd)
          throw new Refusal(409, "CannotPauseSubscription", "Cannot pause this subscription.")
        const until = text(body, "resumes_at")
        if (until !== null && !(Date.parse(until) > Math.max(Date.parse(change.now()), Date.parse(row.periodEnd))))
          throw refused("resumes_at", "Must follow the period end.", until)
        row.pauseAtPeriodEnd = true
        if (until !== null) row.resumesAt = until
      } else if (body.pause_at_period_end === false) {
        if (!row.pauseAtPeriodEnd) throw new Refusal(409, "NoScheduledPause", "No pause is scheduled.")
        delete row.pauseAtPeriodEnd
        delete row.resumesAt
      } else if (body.resume === true) {
        if (row.status !== "paused") throw new Refusal(409, "NotPausedSubscription", "This subscription is not paused.")
        actions.resumePaused(change, row)
      } else if (body.seats !== undefined || body.units !== undefined) {
        const quantity = quantityOf(catalog.sold(row.product), body, true)
        if (!quantity) throw refused("quantity", "Not counted", body)
        if (change.data.seats.filter((s) => s.subscription_id === row.id && s.status !== "revoked").length > quantity)
          throw new Refusal(422, "SeatsAlreadyAssigned", "Take seats first")
        actions.changeQuantity(change, row, quantity)
      } else if (body.pending_update === null) {
        delete row.pending
      } else {
        const field = body.product_id === undefined ? "external_product_id" : "product_id"
        const name = text(body, field)
        if (name === null) throw new Unanswered()
        if (!isBillable(row) || row.cancelAtPeriodEnd) throw cancelled()
        if (row.status === "trial_ended")
          throw new Refusal(403, "InactiveSubscription", `Subscription ${row.id} is not active.`)
        const next = product(productWith(change.data, field === "product_id" ? "id" : "name", name), [field], name)
        if (next.interval === null) throw refused(field, "Product is not recurring.", name)
        actions.changeProduct(change, row, next)
      }
      if (cancellation) {
        row.reason = text(body, "customer_cancellation_reason") ?? undefined
        row.comment = text(body, "customer_cancellation_comment") ?? undefined
      }
      const reads = change.data.lag.state
      change.data.stale = change.data.stale.filter((old) => old.customer !== customer.id)
      if (reads > 0) change.data.stale.push({ customer: customer.id, reads, state: before })
      return { status: 200, body: bodies.subscription(change.data, row) }
    },

    "GET /v1/events/"({ change: { data }, query }) {
      const rows = data.orders
        .filter((row) => row.paid)
        .map((row) => ({
          id: idOf(`paid:${row.id}`),
          source: "system",
          name: "order.paid",
          customer_id: row.customer,
          timestamp: row.paidAt ?? row.createdAt,
          metadata: { order_id: row.id, product_id: idOf(`product:${row.product}`), amount: row.amount + row.tax },
        }))
      return page(
        query,
        rows,
        {
          customer_id: (row, values) => values.includes(row.customer_id),
          source: (row, values) => values.includes(row.source),
          name: (row, values) => values.includes(row.name),
          start_timestamp: (row, [start]) => Date.parse(row.timestamp) >= Date.parse(start!),
        },
        "-timestamp",
      )
    },

    "GET /v1/subscriptions/{id}"({ change: { data }, key }) {
      const row = data.subscriptions.find((s) => s.id === key)
      if (!row) throw notFound()
      return { status: 200, body: bodies.subscription(data, row) }
    },
    "GET /v1/benefit-grants/"({ change: { data }, query }) {
      const rows = data.grants.map((g) => {
        const member = data.members.find(
          (m) => m.customer_id === g.customer && (g.member ? m.id === g.member : m.role === "owner"),
        )
        return {
          id: g.id,
          is_granted: true,
          customer_id: g.customer,
          member_id: member?.id,
          member,
          manually_granted_at: null,
          subscription_id: data.subscriptions.find((s) => s.id === g.source)?.id ?? null,
          order_id: data.orders.find((o) => o.id === g.source)?.id ?? null,
        }
      })
      return page(
        query,
        rows,
        {
          external_customer_id: (r, v) =>
            data.customers.some((c) => c.id === r.customer_id && c.externalId !== null && v.includes(c.externalId)),
          is_granted: (_, v) => v.includes("true"),
        },
        "id",
      )
    },
    "GET /v1/customers/external/{external_id}/members"({ change, key, query }) {
      const c = customerWith(change, key)
      return page(
        query,
        change.data.members.filter((m) => m.customer_id === c.id),
        {},
        "id",
      )
    },
    "GET /v1/customers/{id}/members/{member_id}"({ change, key, memberId }) {
      const member = change.data.members.find((m) => m.id === memberId && m.customer_id === key)
      if (!member) throw notFound()
      return { status: 200, body: member }
    },
    "DELETE /v1/customers/{id}/members/{member_id}"({ change, key, memberId }) {
      const member = change.data.members.find((m) => m.id === memberId && m.customer_id === key)
      if (!member) throw notFound()
      if (member.role === "owner") throw refused("member_id", "Only owner", memberId)
      change.data.members = change.data.members.filter((m) => m.id !== memberId)
      for (const seat of change.data.seats) if (seat.member_id === memberId) seat.status = "revoked"
      change.data.grants = change.data.grants.filter((g) => g.member !== memberId)
      actions.sendState(
        change,
        change.data.customers.find((c) => c.id === key)!,
      )
      return { status: 204 }
    },
    "GET /v1/customer-seats"({ change: { data }, query }) {
      const seats = data.seats.filter(
        (s) => (s.subscription_id ?? s.order_id) === (query.get("subscription_id") ?? query.get("order_id")),
      )
      const purchase = query.has("subscription_id")
        ? data.subscriptions.find((s) => s.id === query.get("subscription_id"))
        : data.orders.find((o) => o.id === query.get("order_id"))
      if (!purchase) throw notFound()
      const total = purchase.quantity ?? 1
      return {
        status: 200,
        body: {
          total_seats: total,
          available_seats: total - seats.filter((s) => s.status !== "revoked").length,
          seats: seats.map((s) => {
            if (s.status === "revoked") return { ...s, member_id: null, member: null, email: null }
            const member = data.members.find((m) => m.id === s.member_id) ?? null
            return { ...s, member, email: member?.email ?? null }
          }),
        },
      }
    },
    "POST /v1/customer-seats"({ change, body }) {
      const { data } = change
      const subscription = data.subscriptions.find((s) => s.id === body.subscription_id)
      const order = data.orders.find((o) => o.id === body.order_id)
      const purchase = subscription ?? order
      if (!purchase || catalog.sold(purchase.product)?.per !== "seat") throw notFound()
      const customer = data.customers.find((c) => c.id === purchase.customer)!
      let member = data.members.find(
        (m) => m.customer_id === customer.id && (m.id === body.member_id || m.external_id === body.external_member_id),
      )
      if (typeof body.email === "string" && typeof body.external_member_id === "string") {
        const email = body.email.toLowerCase()
        if (
          data.members.some(
            (m) =>
              m.customer_id === customer.id &&
              (m.external_id === body.external_member_id) !== (m.email?.toLowerCase() === email),
          )
        )
          throw new Refusal(400, "MemberEmailMismatch", "Member ID and address do not match")
      }
      if (!member && typeof body.email === "string")
        member = data.members.find(
          (m) => m.customer_id === customer.id && m.email.toLowerCase() === String(body.email).toLowerCase(),
        )
      if (!member && typeof body.email === "string") {
        member = {
          id: crypto.randomUUID(),
          customer_id: customer.id,
          external_id: typeof body.external_member_id === "string" ? body.external_member_id : null,
          email: body.email,
          role: "member",
        }
        data.members.push(member)
      }
      if (!member) throw notFound()
      if (
        data.seats.filter((s) => (s.subscription_id ?? s.order_id) === purchase.id && s.status !== "revoked").length >=
        (purchase.quantity ?? 1)
      )
        throw new Refusal(400, "SeatNotAvailable", "No seats")
      const places = data.seats.filter((s) => (s.subscription_id ?? s.order_id) === purchase.id)
      if (places.some((s) => s.status !== "revoked" && s.member_id === member.id))
        throw new Refusal(400, "SeatAlreadyAssigned", "Already assigned")
      const old = places.find((s) => s.status === "revoked")
      const seat = {
        id: old?.id ?? crypto.randomUUID(),
        customer_id: customer.id,
        member_id: member.id,
        order_id: order?.id ?? null,
        subscription_id: subscription?.id ?? null,
        status: body.immediate_claim ? "claimed" : "pending",
      }
      if (old) Object.assign(old, seat)
      else data.seats.push(seat)
      if (subscription) actions.grantSubscription(change, subscription)
      else actions.grant(change, customer.id, purchase.id, catalog.held(purchase.product).benefits)
      actions.sendState(change, customer)
      return { status: 200, body: { ...seat, member } }
    },
    "POST /v1/customer-seats/{seat_id}/resend"({ change, key }) {
      const seat = change.data.seats.find((s) => s.id === key && s.status === "pending")
      if (!seat) throw notFound()
      return { status: 200, body: { ...seat, member: change.data.members.find((m) => m.id === seat.member_id) } }
    },
    "DELETE /v1/customer-seats/{seat_id}"({ change, key }) {
      const { data } = change
      const seat = data.seats.find((s) => s.id === key)
      if (!seat) throw notFound()
      seat.status = "revoked"
      data.grants = data.grants.filter(
        (g) => g.member !== seat.member_id || g.source !== (seat.subscription_id ?? seat.order_id),
      )
      actions.sendState(
        change,
        data.customers.find((c) => c.id === seat.customer_id)!,
      )
      return { status: 204 }
    },
    "GET /v1/orders/"({ change: { data }, query }) {
      const rows = data.orders.map((row) => bodies.order(data, row))
      return page(
        query,
        rows,
        {
          created_after: (row, [value]) => Date.parse(row.created_at) > Date.parse(value!),
          created_before: (row, [value]) => Date.parse(row.created_at) < Date.parse(value!),
          external_customer_id: ({ customer }, values) => values.some((value) => value === customer.external_id),
          customer_id: (row, values) => values.includes(row.customer_id),
          checkout_id: (row, values) => row.checkout_id !== null && values.includes(row.checkout_id),
          product_id: (row, values) => values.includes(row.product_id),
          external_product_id: (row, values) => values.some((value) => idOf(`product:${value}`) === row.product_id),
          billing_reason: (row, values) => values.includes(row.billing_reason),
          status: (row, values) => values.includes(row.status),
        },
        "-created_at",
      )
    },

    "POST /v1/orders/{id}/invoice"({ change, key }) {
      const order = change.data.orders.find((o) => o.id === key)
      if (!order) throw notFound()
      order.invoice ??= { token: crypto.randomUUID(), expires: change.now() }
      return { status: 202 }
    },
    "GET /v1/orders/{id}/invoice"({ change, key }) {
      const order = change.data.orders.find((o) => o.id === key)
      if (!order) throw notFound()
      if (!order.invoice) throw new Refusal(404, "InvoiceDoesNotExist", "Invoice not generated")
      if (order.invoice.expires <= change.now())
        order.invoice = {
          token: crypto.randomUUID(),
          expires: new Date(Date.parse(change.now()) + 60000).toISOString(),
        }
      return { status: 200, body: { url: bodies.invoice(order.invoice.token) } }
    },
    "GET /v1/orders/{id}"({ change: { data }, key }) {
      const row = data.orders.find(({ id }) => id === key)
      if (!row) throw notFound()
      return { status: 200, body: bodies.order(data, row) }
    },

    "POST /v1/refunds/"({ change, body }) {
      known(body, POLAR_FIELDS.schemas.RefundCreate)
      const row = change.data.orders.find((o) => o.id === body.order_id)
      if (!row) throw notFound()
      if (row.disputed) throw new Refusal(403, "RefundDisputedPayment", "The payment is disputed.")
      if (row.subscription && body.revoke_benefits)
        throw new Refusal(400, "RevokeSubscriptionBenefitsProhibited", "End the subscription separately.")
      const { amount, reason } = body
      if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1)
        throw wrong("amount", "Expected a positive amount.", amount)
      if (
        typeof reason !== "string" ||
        ![
          "duplicate",
          "fraudulent",
          "customer_request",
          "service_disruption",
          "satisfaction_guarantee",
          "other",
        ].includes(reason)
      )
        throw wrong("reason", "Unknown reason.", reason)
      if (!row.paid || amount > row.amount - row.refunded)
        throw refused("amount", "Refund amount exceeds refundable amount.", amount)
      const refund = actions.refund(change, row, amount, body.revoke_benefits === true, reason, metadata(body))
      return { status: 201, body: bodies.refund(change.data, refund) }
    },

    "GET /v1/disputes/"({ change: { data }, query }) {
      return page(
        query,
        data.orders.flatMap((row) => (row.dispute ? [bodies.dispute(data, row)] : [])),
        {
          order_id: (row, values) => values.includes(row.order_id),
          status: (row, values) => values.includes(row.status),
        },
        "-created_at",
      )
    },
    "GET /v1/disputes/{id}"({ change: { data }, key }) {
      const row = data.orders.find((o) => o.dispute?.id === key)
      if (!row) throw notFound()
      return { status: 200, body: bodies.dispute(data, row) }
    },
    "GET /v1/refunds/"({ change: { data }, query }) {
      const rows = data.refunds.map((row) => bodies.refund(data, row))
      return page(query, rows, { order_id: (row, values) => values.includes(row.order_id) }, "-created_at")
    },

    "GET /v1/products/"({ change: { data }, query }) {
      const rows = productsIn(data).map((row) => catalog.product(row, data.createdAt))
      return page(
        query,
        rows,
        { external_id: (row, values) => values.includes(row.external_id), catalog_status: onSale },
        "-created_at",
      )
    },

    "GET /v1/products/{id}"({ change: { data }, key }) {
      const found = productWith(data, "id", key)
      if (!found) throw notFound()
      return { status: 200, body: catalog.product(found, data.createdAt) }
    },

    "GET /v1/license-keys/{id}": (call) => license("read", call),
    "POST /v1/license-keys/activate": (call) => license("activate", call),
    "POST /v1/license-keys/deactivate": (call) => license("deactivate", call),
    "POST /v1/license-keys/validate": (call) => license("validate", call),
    "GET /v1/benefits/"({ change: { data }, query }) {
      const names = new Set(productsIn(data).flatMap(({ benefits }) => benefits))
      const rows = [...names].map((name) => catalog.benefit(name, data.createdAt))
      return page(
        query,
        rows,
        { external_id: (row, values) => values.includes(row.external_id), catalog_status: onSale },
        "-created_at",
      )
    },

    "GET /v1/meters/"({ change: { data }, query }) {
      const rows = catalog.meters.map((name) => catalog.meter(name, data.createdAt))
      return page(
        query,
        rows,
        { external_id: (row, values) => values.includes(row.external_id), catalog_status: onSale },
        "name",
      )
    },

    "GET /v1/webhooks/endpoints"({ change: { data }, query }) {
      const endpoint = {
        external_id: null,
        created_at: data.createdAt,
        modified_at: null,
        id: idOf("webhook-endpoint"),
        url: webhookUrl(),
        name: null,
        api_version: POLAR_VERSION,
        format: "raw",
        organization_id: ORGANIZATION,
        events: POLAR_FIELDS.values.WebhookEventType,
        enabled: true,
        uses_standard_webhook_signature: true,
      }
      return page(query, [endpoint], {}, "-created_at")
    },

    "POST /v1/events/ingest"({ change, body }) {
      known(body, POLAR_FIELDS.schemas.EventsIngest)
      const { events } = body
      if (!Array.isArray(events)) throw wrong("events", "Input should be a valid list", events, "list_type")
      const { data } = change
      const issues = events.flatMap((event: unknown, at) => eventIssues(event, at))
      if (issues.length) throw invalid(...issues)
      const ids = new Set(data.usage.map(({ id }) => id))
      const added = (events as Array<Record<string, unknown>>).flatMap((event) => {
        const id = event.external_id == null ? null : String(event.external_id)
        if (id !== null && ids.has(id)) return []
        if (id !== null) ids.add(id)
        const linked = event.customer_id
        const external =
          typeof linked === "string"
            ? data.customers.find((customer) => customer.id === linked && customer.deletedAt === null)?.externalId
            : String(event.external_customer_id)
        if (external == null) return []
        const amount = Number((event.metadata as { amount?: unknown } | undefined)?.amount ?? 0)
        return [
          {
            id,
            externalCustomerId: external,
            ...(typeof linked === "string" ? { customerId: linked } : {}),
            name: String(event.name),
            at: new Date(event.timestamp === undefined ? now() : String(event.timestamp)).toISOString(),
            amount: Number.isFinite(amount) ? amount : 0,
          },
        ]
      })
      data.usage.push(...added)
      const counted = new Set(
        added.filter(({ name }) => catalog.meters.includes(name)).map(({ externalCustomerId }) => externalCustomerId),
      )
      for (const id of counted) {
        const customer = byExternalId(change, id)
        if (customer) actions.sendState(change, customer)
      }
      return { status: 200, body: { inserted: added.length, duplicates: events.length - added.length } }
    },
  }

  const routes = Object.entries(operations).map(([operation, run]) => {
    const [method, pattern] = operation.split(" ") as [string, string]
    const names = pattern.split("/")
    return { method, names, at: names.findIndex((name) => name.startsWith("{")), run }
  })

  const matches = (names: string[], segments: string[]) =>
    names.length === segments.length &&
    names.every((name, at) => (name.startsWith("{") ? segments[at] !== "" : name === segments[at]))

  function run(change: Change, request: Request, body: unknown): Answer {
    const { data } = change
    if (data.failure !== null)
      return {
        status: data.failure,
        body: { error: FAILURES[data.failure] ?? "FakeFailure", detail: "fakePolar.fail makes this call fail" },
      }
    const { pathname, searchParams } = new URL(request.url)
    const segments = pathname.split("/")
    const route = routes.find(({ method, names }) => method === request.method && matches(names, segments))
    // A literal operation such as /orders/export is more specific than /orders/{id}.
    const exact = data.answers?.[request.method + " " + pathname]
    if (route && route.at !== -1 && exact !== undefined) return { status: 200, body: exact ?? undefined }
    if (!route) {
      for (const [operation, body] of Object.entries(data.answers ?? {})) {
        const [method, path] = operation.split(" ")
        if (method === request.method && path && matches(path.split("/"), segments))
          return { status: 200, body: body ?? undefined }
      }
      throw new Unanswered()
    }
    let key = route.at === -1 ? "" : decodeURIComponent(segments[route.at]!)
    if (route.names[route.at] === "{id}") {
      if (!UUID.test(key))
        throw invalid({ type: "uuid_parsing", loc: ["path", "id"], msg: "Input should be a valid UUID", input: key })
      key = key.toLowerCase()
    }
    if (body !== undefined && !isObject(body))
      throw invalid({ type: "dict_type", loc: ["body"], msg: "Input should be a valid dictionary", input: body })
    return route.run({
      change,
      key,
      session: request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1],
      memberId: segments.at(-1)!,
      query: searchParams,
      body: body ?? {},
    })
  }

  /** The answer to a request of the module, or `undefined` for one the fake has none for. */
  return async (request: Request): Promise<Response | undefined> => {
    const sent = await request.text()
    const body: unknown = sent === "" ? undefined : JSON.parse(sent)
    return store.change((change) => {
      let answer: Answer
      try {
        answer = run(change, request, body)
      } catch (error) {
        if (error instanceof Unanswered) return undefined
        if (!(error instanceof Refusal)) throw error
        answer = error.answer
      }
      return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
        status: answer.status,
        headers: {
          "content-type": "application/json",
          "polar-version": POLAR_VERSION,
          // Polar's has whole seconds; with the milliseconds a state that is read orders with a webhook of the same second.
          date: change.now(),
        },
      })
    })
  }
}
