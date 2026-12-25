import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readFile, writeFile } from "node:fs/promises"
import { signingKeys, verifyWebhook } from "../server/signature.ts"
import { fakeApp, ORIGIN, PRODUCTS, type FakeApp } from "../../test/fake-app.ts"
import { problemsOf, type SchemaName } from "../../test/schema.ts"
import { periodEnd, type FakeData } from "./data.ts"
import { NOTE } from "./pages.ts"

const DAY = 86_400_000
const RETURN_TO = "https://shop.example/thanks?id={CHECKOUT_ID}"

let app: FakeApp
beforeEach(async () => {
  app = await fakeApp()
})
afterEach(() => app.close())

interface Row {
  id: string
  [field: string]: any
}

/** The parsed answer, whose status and schema are checked. */
async function ask(method: string, path: string, body: unknown, status: number, schema?: SchemaName): Promise<Row> {
  const response = (await app.answer(method, path, body))!
  const text = await response.text()
  expect({ path, status: response.status, text }).toMatchObject({ path, status })
  expect(response.headers.get("polar-version")).toBe("2027-01")
  const data = text === "" ? undefined : JSON.parse(text)
  if (status === 422) {
    // Polar names the error of a 422 too, which its OpenAPI file does not say.
    const { error, ...described } = data
    expect(error).toMatch(/^(?:Polar)?RequestValidationError$/)
    expect(problemsOf("HTTPValidationError", described)).toEqual([])
  } else if (schema) expect(problemsOf(schema, data)).toEqual([])
  await app.settle()
  return data
}

async function list(path: string, schema: SchemaName): Promise<Row[]> {
  const { items, pagination } = await ask("GET", path, undefined, 200)
  expect(problemsOf("Pagination", pagination)).toEqual([])
  for (const item of items) expect(problemsOf(schema, item)).toEqual([])
  return items
}

const stateOf = (id = "u1") =>
  ask("GET", `/v1/customers/external/${id}/state`, undefined, 200, "CustomerStateIndividual")
const checkout = (fields: Record<string, unknown> = {}) =>
  ask("POST", "/v1/checkouts/", { external_products: ["pro-monthly"], ...fields }, 201, "Checkout")
const portal = (id = "u1") =>
  ask(
    "POST",
    "/v1/customer-sessions/",
    { external_customer_id: id, return_url: "https://shop.example/" },
    201,
    "CustomerSession",
  )
const last = (url: string) => url.slice(url.lastIndexOf("/") + 1)
const types = () => app.webhooks.map(({ body }) => JSON.parse(body).type as string)

const PAYLOADS: Record<string, SchemaName> = {
  "customer.state_changed": "WebhookCustomerStateChangedPayload",
  "customer.deleted": "WebhookCustomerDeletedPayload",
  "dispute.created": "WebhookDisputeCreatedPayload",
  "dispute.updated": "WebhookDisputeUpdatedPayload",
  "order.paid": "WebhookOrderPaidPayload",
  "order.refunded": "WebhookOrderRefundedPayload",
}

test("an answer matches one method and template until reset", async () => {
  await app.act("answer", "GET", "/v1/orders/export", "id,price")
  expect(await (await app.answer("GET", "/v1/orders/export"))!.json()).toBe("id,price")
  await app.act("answer", "DELETE", "/v1/discounts/{id}", null)
  expect(await (await app.answer("DELETE", "/v1/discounts/abc"))!.text()).toBe("")
  const path = "/v1/discounts/{id}"
  await app.act("answer", "PATCH", path, { id: "abc", name: "January" })
  expect(await app.answer("GET", "/v1/discounts/abc")).toBeUndefined()
  expect(await ask("PATCH", "/v1/discounts/abc", {}, 200)).toEqual({ id: "abc", name: "January" })
  await app.act("reset")
  expect(await app.answer("PATCH", "/v1/discounts/abc", {})).toBeUndefined()
})
describe("webhooks", () => {
  test("dispute changes follow the webhook and lookup schemas", async () => {
    await app.act("pay", "u1", "handbook")
    for (const status of ["needs_response", "under_review", "won"]) {
      await app.act("dispute", "u1", "handbook", status)
      const row = app.webhooks.findLast((h) => JSON.parse(h.body).type.startsWith("dispute."))!
      const payload = JSON.parse(row.body)
      expect(problemsOf(PAYLOADS[payload.type]!, payload)).toEqual([])
      await ask("GET", "/v1/disputes/" + payload.data.id, undefined, 200, "Dispute")
    }
  })
  test("are signed, follow Polar's schemas and are taken by the module's own step", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("pay", "u1", "handbook")
    await app.act("refund", "u1", "handbook", { revoke: true })
    await ask("DELETE", "/v1/customers/external/u1?anonymize=true", undefined, 204)
    expect(types()).toEqual([
      "customer.state_changed",
      "order.paid",
      "customer.state_changed",
      "order.paid",
      "customer.state_changed",
      "order.refunded",
      "customer.state_changed",
      "customer.deleted",
      "customer.state_changed",
      "customer.state_changed",
    ])
    const keys = signingKeys(app.fake.secret())
    for (const { headers, body, status } of app.webhooks) {
      expect(status).toBe(202)
      const bytes = new TextEncoder().encode(body)
      expect(
        await verifyWebhook(
          new Headers(headers),
          async () => bytes,
          keys,
          () => app.state.now,
        ),
      ).toBe(bytes)
      const payload = JSON.parse(body)
      expect(problemsOf(PAYLOADS[payload.type]!, payload)).toEqual([])
    }
    expect(await app.benefits()).toEqual([])
  })

  test("that were held, sent twice or sent in reverse end in the same copy", async () => {
    const copies = []
    for (const [index, release] of [
      {},
      { twice: true },
      { reversed: true },
      { twice: true, reversed: true },
    ].entries()) {
      const id = `u${index}`
      await app.act("holdWebhooks")
      await app.act("pay", id, "team-monthly")
      await app.act("pay", id, "handbook")
      await app.act("refund", id, "handbook", { revoke: true })
      await app.act("cancel", id)
      expect(await app.copy(id)).toBeUndefined()
      await app.act("releaseWebhooks", release)
      expect(await app.benefits(id)).toEqual(["pro", "team"])
      const { subscriptions } = (await app.copy(id))!
      copies.push(subscriptions.map(({ product, status, cancelled }) => ({ product, status, cancelled })))
    }
    expect(copies).toEqual(Array(4).fill([{ product: "team-monthly", status: "active", cancelled: true }]))
  })

  test("that were dropped leave the copy behind Polar", async () => {
    await app.act("holdWebhooks")
    await app.act("pay", "u1", "handbook")
    await app.act("releaseWebhooks", { drop: true })
    await app.act("deliver")
    expect(await app.copy()).toBeUndefined()
    expect((await stateOf()).granted_benefits).toHaveLength(1)
  })

  test("that the app answered with an error wait, over a restart too, and are sent again", async () => {
    app.state.down = true
    await app.act("pay", "u1", "handbook")
    expect(app.webhooks.map(({ status }) => status)).toEqual([500, 500, 500])
    expect(JSON.parse(await readFile(app.file, "utf8")).webhooks).toHaveLength(3)
    app.state.down = false
    app.state.now += 10 * 60_000
    await app.act("deliver")
    expect(await app.benefits()).toEqual(["handbook"])
    expect(app.webhooks[3]!.headers["webhook-id"]).toBe(app.webhooks[0]!.headers["webhook-id"]!)
    await app.act("deliver")
    expect(app.webhooks).toHaveLength(6)
  })

  test("of a purchase come in Polar's order, after an empty state for a new customer", async () => {
    const sent = () =>
      app.webhooks.splice(0).map(({ body }) => {
        const { type, data } = JSON.parse(body)
        if (type !== "customer.state_changed") return type
        return [data.active_subscriptions.length, data.granted_benefits.length]
      })
    for (const [product, subscriptions] of [
      ["pro-monthly", 1],
      ["handbook", 0],
    ] as const) {
      const { id } = await checkout({ external_products: [product], external_customer_id: product })
      await app.page("checkout", id, { action: "pay", email: `${product}@shop.test` })
      expect(sent()).toEqual([[0, 0], "order.paid", [subscriptions, 1]])
    }
    await app.act("pay", "handbook", "handbook")
    expect(sent()).toEqual(["order.paid", [0, 2]])
  })

  test("of a deleted customer keep the external ID, which can be used again", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const { id } = await stateOf()
    app.webhooks.length = 0
    await ask("DELETE", "/v1/customers/external/u1?anonymize=true", undefined, 204)
    const sent = app.webhooks.map(({ body }) => JSON.parse(body))
    expect(
      sent.map(({ type, data }) => [
        type,
        data.external_id,
        data.metadata.__external_id,
        data.active_subscriptions?.length,
      ]),
    ).toEqual([
      ["customer.deleted", "u1", "u1", undefined],
      ["customer.state_changed", "u1", "u1", 1],
      ["customer.state_changed", "u1", "u1", 0],
    ])
    for (const { data } of sent) expect([data.id, data.deleted_at]).toEqual([id, expect.any(String)])
    expect(await app.benefits()).toEqual([])
    await ask("GET", "/v1/customers/external/u1/state", undefined, 404, "ResourceNotFound")

    await app.act("pay", "u1", "handbook")
    expect((await stateOf()).id).not.toBe(id)
    expect(await app.benefits()).toEqual(["handbook"])
  })
})

describe("time and money", () => {
  test("a tax is on top of the price, and what is refunded is told without it", async () => {
    await app.act("pay", "u1", "handbook", { tax: 190 })
    const amounts = async () => {
      const [order] = await list("/v1/orders/", "Order")
      const { status, total_amount, refunded_amount, refunded_tax_amount, refundable_amount } = order!
      return [status, total_amount, refunded_amount, refunded_tax_amount, refundable_amount]
    }
    expect(await amounts()).toEqual(["paid", 1190, 0, 0, 1000])
    await app.act("refund", "u1", "handbook", { amount: 400 })
    expect(await amounts()).toEqual(["partially_refunded", 1190, 400, 76, 600])
    await app.act("refund", "u1", "handbook")
    expect(await amounts()).toEqual(["refunded", 1190, 1000, 190, 0])
  })

  test("a renewal moves the period and is paid", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const [before] = (await stateOf()).active_subscriptions
    await app.act("renew", "u1")
    const [after] = (await stateOf()).active_subscriptions
    expect(after.current_period_start).toBe(before.current_period_end)
    const orders = await list("/v1/orders/", "Order")
    expect(orders.map(({ billing_reason, status, total_amount }) => [billing_reason, status, total_amount])).toEqual([
      ["subscription_cycle", "paid", 1000],
      ["subscription_create", "paid", 1000],
    ])
    expect(await app.benefits()).toEqual(["pro"])
  })

  test("an ended trial appears only in the full or status list and can be paid in the portal", async () => {
    await app.act("endTrial", "u1", "pro-monthly")
    expect((await stateOf()).active_subscriptions).toEqual([])
    expect(await app.benefits()).toEqual([])
    expect(await list("/v1/orders/", "Order")).toEqual([])
    const path = "/v1/subscriptions/?external_customer_id=u1"
    const [trial] = await list(path, "Subscription")
    expect(trial?.status).toBe("trial_ended")
    expect(await list(path + "&status=trial_ended", "Subscription")).toEqual([trial])
    for (const active of [true, false]) expect(await list(path + "&active=" + active, "Subscription")).toEqual([])
    const token = last((await portal()).customer_portal_url)
    expect(await (await app.page("portal", token)).text()).toContain("Add a card")
    await app.page("portal", token, { action: "pay", subscription: trial!.id })
    expect(await app.benefits()).toEqual(["pro"])
    expect((await stateOf()).active_subscriptions).toMatchObject([{ id: trial!.id, status: "active" }])
    expect(await list("/v1/orders/", "Order")).toHaveLength(1)
  })

  test("a failed renewal takes the benefits until the open order is paid", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("failPayment", "u1")
    expect(await app.benefits()).toEqual([])
    expect((await stateOf()).active_subscriptions).toEqual([])
    const [subscription] = await list("/v1/subscriptions/?external_customer_id=u1&status=past_due", "Subscription")
    expect(subscription!.past_due_at).toBeString()
    const [open] = await list("/v1/orders/", "Order")
    expect(open).toMatchObject({ status: "pending", paid: false, due_amount: 1000 })
    await app.act("failPayment", "u1")
    expect(await list("/v1/orders/", "Order")).toHaveLength(2)

    await app.act("renew", "u1")
    expect(await app.benefits()).toEqual(["pro"])
    expect(await ask("GET", `/v1/orders/${open!.id}`, undefined, 200, "Order")).toMatchObject({
      status: "paid",
      due_amount: 0,
    })
    expect(await list("/v1/orders/", "Order")).toHaveLength(2)
  })

  test("a cancelled subscription keeps its benefits until its period ends, or loses them now", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("cancel", "u1")
    const [subscription] = (await stateOf()).active_subscriptions
    expect(subscription).toMatchObject({ cancel_at_period_end: true, ends_at: subscription.current_period_end })
    expect(await app.benefits()).toEqual(["pro"])
    await app.act("renew", "u1")
    expect(await app.benefits()).toEqual([])
    expect(await list("/v1/orders/", "Order")).toHaveLength(1)

    await app.act("pay", "u2", "pro-monthly")
    await app.act("cancel", "u2", { now: true })
    expect(await app.benefits("u2")).toEqual([])
  })

  test("a refund takes a benefit away only with revoke, and an amount refunds a part", async () => {
    await app.act("pay", "u1", "handbook")
    await app.act("refund", "u1", "handbook", { amount: 400 })
    const refunded = async () => {
      const [order] = await list("/v1/orders/", "Order")
      return [order!.status, order!.refunded_amount, order!.refundable_amount]
    }
    expect(await refunded()).toEqual(["partially_refunded", 400, 600])
    expect(await app.benefits()).toEqual(["handbook"])
    await app.act("refund", "u1", "handbook", { revoke: true })
    expect(await refunded()).toEqual(["refunded", 1000, 0])
    expect(await app.benefits()).toEqual([])
  })

  test("a benefit two purchases opened stays while one of them holds", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("pay", "u1", "team-monthly")
    const rows = await list("/v1/subscriptions/", "Subscription")
    const team = rows.find(({ product }) => product.external_id === "team-monthly")!
    await ask("PATCH", `/v1/subscriptions/${team.id}`, { revoke: true }, 200, "Subscription")
    expect(await app.benefits()).toEqual(["pro"])
  })

  test("a period ends on the same day of the next month, or on its last", () => {
    expect(periodEnd("2027-01-31T10:00:00.000Z", "month")).toBe("2027-02-28T10:00:00.000Z")
    expect(periodEnd("2027-12-10T10:00:00.000Z", "month")).toBe("2028-01-10T10:00:00.000Z")
    expect(periodEnd("2028-02-29T10:00:00.000Z", "year")).toBe("2029-02-28T10:00:00.000Z")
    expect(periodEnd("2027-01-01T10:00:00.000Z", "week")).toBe("2027-01-08T10:00:00.000Z")
    expect(periodEnd("2026-11-30T10:00:00.000Z", "month", 3)).toBe("2027-02-28T10:00:00.000Z")
    expect(periodEnd("2027-01-01T10:00:00.000Z", "week", 2)).toBe("2027-01-15T10:00:00.000Z")
  })
})

describe("the API", () => {
  test("a checkout is made, read and refused as Polar does", async () => {
    const made = await checkout({ external_customer_id: "u1", success_url: RETURN_TO, metadata: { plan: "a" } })
    expect(made).toMatchObject({
      status: "open",
      url: `${ORIGIN}/_hamur/polar/fake/checkout/${made.id}`,
      success_url: `https://shop.example/thanks?id=${made.id}`,
      total_amount: 1000,
      currency: "usd",
      external_customer_id: "u1",
      customer_id: null,
    })
    expect(await ask("GET", `/v1/checkouts/${made.id}`, undefined, 200, "Checkout")).toEqual(made)
    app.state.now += DAY
    expect(await ask("GET", `/v1/checkouts/${made.id}`, undefined, 200)).toMatchObject({ status: "expired" })

    await ask("GET", `/v1/checkouts/${crypto.randomUUID()}`, undefined, 404, "ResourceNotFound")
    await ask("GET", "/v1/checkouts/nope", undefined, 422, "HTTPValidationError")
    const refused = async (body: unknown) =>
      (await ask("POST", "/v1/checkouts/", body, 422, "HTTPValidationError")).detail[0]
    expect(await refused({ external_products: ["pro-monthly", "nope"] })).toMatchObject({
      loc: ["body", "external_products", 1],
      msg: "Product does not exist.",
    })
    expect(await refused({})).toEqual({
      type: "missing",
      loc: ["body", "products", "products"],
      msg: "Field required",
      input: {},
    })
    expect((await refused({ external_products: [] })).loc).toEqual(["body", "external", "external_products"])
    expect(await refused({ external_products: ["handbook"], success_url: "javascript:alert(1)" })).toMatchObject({
      loc: ["body", "external", "success_url"],
    })
  })

  test("a portal session is for a customer Polar knows", async () => {
    const body = { external_customer_id: "u1" }
    const { detail } = await ask("POST", "/v1/customer-sessions/", body, 422, "HTTPValidationError")
    expect(detail[0]).toMatchObject({ loc: ["body", "external_customer_id"], msg: "Customer does not exist." })
    await app.act("pay", "u1", "handbook")
    const session = await portal()
    expect(session.customer_portal_url).toBe(`${ORIGIN}/_hamur/polar/fake/portal/${session.token}`)
  })

  test("customers are found by email, given an external ID once, and deleted", async () => {
    const made = await checkout()
    await app.page("checkout", made.id, { action: "pay", email: "Ada@Shop.test" })
    const [guest] = await list("/v1/customers/?email=ada@shop.test", "CustomerIndividual")
    expect(guest).toMatchObject({ external_id: null, email: "Ada@Shop.test" })
    expect(await list("/v1/customers/?email=ada", "CustomerIndividual")).toEqual([])
    expect(await list("/v1/customers/?active=false", "CustomerIndividual")).toEqual([])

    const path = `/v1/customers/${guest!.id}`
    await ask("PATCH", path, { external_id: "u1" }, 200, "CustomerIndividual")
    expect(await app.benefits()).toEqual(["pro"])
    const again = await ask("PATCH", path, { external_id: "u2" }, 422, "HTTPValidationError")
    expect([again.error, again.detail[0].msg]).toEqual([
      "PolarRequestValidationError",
      "Customer external ID cannot be updated.",
    ])
    for (const external_id of [null, ""])
      expect(await ask("PATCH", path, { external_id }, 422)).toEqual({
        error: "RequestValidationError",
        detail: [
          { type: "string_type", loc: ["body", "external_id"], msg: "Input should be a valid string", input: null },
        ],
      } as never)
    await ask("PATCH", `/v1/customers/${crypto.randomUUID()}`, { external_id: "u3" }, 404, "ResourceNotFound")

    expect(await ask("DELETE", "/v1/customers/external/u1?anonymize=true", undefined, 204)).toBeUndefined()
    expect(await app.benefits()).toEqual([])
    await ask("GET", "/v1/customers/external/u1/state", undefined, 404, "ResourceNotFound")
    await ask("DELETE", "/v1/customers/external/u1", undefined, 404, "ResourceNotFound")
    expect(await list("/v1/customers/", "CustomerIndividual")).toEqual([])
    const [order] = await list("/v1/orders/", "Order")
    expect(order!.customer.external_id).toBe("u1")
  })

  test("a checkout for an ID without a customer is sold to the customer with the email, and the ID is lost", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const { id, email } = await stateOf()
    const wanted = { external_products: ["handbook"], external_customer_id: "u8", customer_email: email }
    const made = await checkout(wanted)
    expect(made.customer_id).toBeNull()
    await app.page("checkout", made.id, { action: "pay", email })
    expect(await ask("GET", `/v1/checkouts/${made.id}`, undefined, 200, "Checkout")).toMatchObject({
      status: "succeeded",
      customer_id: id,
      external_customer_id: "u8",
    })
    await ask("GET", "/v1/customers/external/u8/state", undefined, 404, "ResourceNotFound")
    expect(await app.benefits()).toEqual(["handbook", "pro"])
    expect(await app.benefits("u8")).toBeUndefined()

    const body = { email: "u8@shop.test", external_id: "u8", name: "Eight" }
    const known = await ask("POST", "/v1/customers/", body, 201, "CustomerIndividual")
    expect(known).toMatchObject(body)
    const bound = await checkout(wanted)
    expect(bound.customer_id).toBe(known.id)
    await app.page("checkout", bound.id, { action: "pay", email })
    expect(await app.benefits("u8")).toEqual(["handbook"])
  })

  test("a customer with an email or an ID that is taken is refused", async () => {
    await app.act("pay", "u1", "handbook")
    const { email } = await stateOf()
    const refusal = (field: string, msg: string, input: string) => ({
      error: "PolarRequestValidationError",
      detail: [{ type: "value_error", loc: ["body", field], msg, input }],
    })
    const create = (body: unknown): Promise<unknown> => ask("POST", "/v1/customers/", body, 422)
    expect(await create({ email, external_id: "u7" })).toEqual(
      refusal("email", "A customer with this email address already exists.", email),
    )
    expect(await create({ email: "u7@shop.test", external_id: "u1" })).toEqual(
      refusal("external_id", "A customer with this external ID already exists.", "u1"),
    )
  })

  test("an email address whose domain takes no mail is refused", async () => {
    const refusal = async (path: string, body: unknown) => {
      const { error, detail } = await ask("POST", path, body, 422)
      expect(error).toBe("RequestValidationError")
      return detail
    }
    const email = "ada@example.com"
    const reason = "The domain name example.com does not accept email."
    const shared = { type: "value_error", input: email, ctx: { email, reason } }
    const msg = `${email} is not a valid email address: ${reason}`
    expect(await refusal("/v1/checkouts/", { external_products: ["handbook"], customer_email: email })).toEqual([
      { ...shared, loc: ["body", "external", "customer_email"], msg },
    ])
    expect(await refusal("/v1/customers/", { email })).toEqual([
      { ...shared, loc: ["body", "individual", "email"], msg },
    ])
    const local = "The part after the @-sign is not valid. It should have a period."
    expect(await refusal("/v1/customers/", { email: "x@localhost" })).toEqual([
      {
        type: "value_error",
        loc: ["body", "individual", "email"],
        msg: `value is not a valid email address: ${local}`,
        input: "x@localhost",
        ctx: { reason: local },
      },
    ])
    await refusal("/v1/customers/", { email: "x@mail.example.com" })
    await app.act("pay", email, "handbook")
    expect((await stateOf(email)).email).toBe("ada-example.com@buyer.test")
  })

  test("a product the config has lost is archived, listed as live and not sold", async () => {
    await app.act("pay", "u1", "handbook")
    await app.act("pay", "u1", "pro-monthly")
    const { id } = (await stateOf()).active_subscriptions[0]
    await writeFile(app.file, (await readFile(app.file, "utf8")).replaceAll('"handbook"', '"old-book"'))
    const listed = await list(
      "/v1/products/?external_id=old-book&external_id=pro-monthly&catalog_status=live",
      "Product",
    )
    expect(listed.map(({ external_id, is_archived }) => [external_id, is_archived])).toEqual([
      ["pro-monthly", false],
      ["old-book", true],
    ])
    const refusal = (loc: unknown[]) => ({
      error: "PolarRequestValidationError",
      detail: [{ type: "value_error", loc: ["body", ...loc], msg: "Product is archived.", input: "old-book" }],
    })
    const refused = (method: string, path: string, body: unknown): Promise<unknown> => ask(method, path, body, 422)
    expect(await refused("POST", "/v1/checkouts/", { external_products: ["old-book"] })).toEqual(
      refusal(["external_products", 0]),
    )
    expect(await refused("PATCH", `/v1/subscriptions/${id}`, { external_product_id: "old-book" })).toEqual(
      refusal(["external_product_id"]),
    )
  })

  test("lag gives the old state for a few reads after a change, and none without it", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const [{ id }] = (await stateOf()).active_subscriptions
    const change = (product: string) =>
      ask("PATCH", `/v1/subscriptions/${id}`, { external_product_id: product }, 200, "Subscription")
    const product = async () => (await stateOf()).active_subscriptions[0].external_product_id
    await change("team-monthly")
    expect(await product()).toBe("team-monthly")
    await app.act("lag", { state: 2 })
    await change("pro-monthly")
    expect([await product(), await product(), await product()]).toEqual(["team-monthly", "team-monthly", "pro-monthly"])
    expect(await app.benefits()).toEqual(["pro"])
  })

  test.each(["current", "legacy"])(
    "an order in a %s file keeps the period of an archived product after a change of plan",
    async (version) => {
      await app.act("pay", "u1", "pro-monthly")
      if (version === "legacy") {
        const file: FakeData = JSON.parse(await readFile(app.file, "utf8"))
        delete file.orders[0]!.period!.interval
        delete file.orders[0]!.period!.intervalCount
        delete file.subscriptions[0]!.intervalCount
        await writeFile(app.file, JSON.stringify(file))
      }
      const [{ id }] = (await stateOf()).active_subscriptions
      app.state.now += DAY
      await ask("PATCH", `/v1/subscriptions/${id}`, { external_product_id: "pro-yearly" }, 200, "Subscription")
      await writeFile(app.file, (await readFile(app.file, "utf8")).replaceAll('"pro-monthly"', '"old-plan"'))
      const [plan] = await list("/v1/products/?external_id=old-plan&catalog_status=live", "Product")
      const original = (await list("/v1/orders/", "Order")).find((row) => row.billing_reason === "subscription_create")
      const period = { recurring_interval: "month", recurring_interval_count: 1 }
      expect(original?.product).toMatchObject(period)
      expect(plan).toMatchObject(period)
    },
  )

  test("a legacy order keeps its own period when the same product name is sold yearly later", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const [{ id }] = (await stateOf()).active_subscriptions
    const change = (product: string) =>
      ask("PATCH", `/v1/subscriptions/${id}`, { external_product_id: product }, 200, "Subscription")
    await change("team-monthly")
    // The old product is now configured as pro-yearly. The legacy order only recorded its dates.
    const file: FakeData = JSON.parse(await readFile(app.file, "utf8"))
    const order = file.orders[0]!
    order.product = "pro-yearly"
    delete order.period!.interval
    delete order.period!.intervalCount
    await writeFile(app.file, JSON.stringify(file))
    await change("pro-yearly")
    await change("team-monthly")
    await writeFile(app.file, (await readFile(app.file, "utf8")).replaceAll('"pro-yearly"', '"old-plan"'))
    const original = (await list("/v1/orders/", "Order")).find((row) => row.id === order.id)
    expect(original?.product).toMatchObject({ recurring_interval: "month", recurring_interval_count: 1 })
  })

  test("a subscription changes its product, is cancelled and is resumed", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const [{ id, current_period_end: end }] = (await stateOf()).active_subscriptions
    const patch = (body: unknown, status = 200, schema: SchemaName = "Subscription") =>
      ask("PATCH", `/v1/subscriptions/${id}`, body, status, status === 200 ? schema : undefined)

    expect(await patch({ external_product_id: "team-monthly" })).toMatchObject({ current_period_end: end })
    expect(await app.benefits()).toEqual(["pro", "team"])
    expect(await list("/v1/orders/", "Order")).toHaveLength(1)
    app.state.now += 15 * DAY
    expect(await patch({ external_product_id: "pro-yearly" })).toMatchObject({ recurring_interval: "year" })
    expect(await app.benefits()).toEqual(["pro"])
    const [change] = await list("/v1/orders/", "Order")
    expect(change!.billing_reason).toBe("subscription_update")
    expect(change!.total_amount).toBeWithin(400, 600)

    expect((await patch({ external_product_id: "handbook" }, 422)).detail[0].msg).toBe("Product is not recurring.")
    expect((await patch({ cancel_at_period_end: false }, 409)).error).toBe("SubscriptionNotScheduledToCancel")
    expect(await patch({ cancel_at_period_end: true })).toMatchObject({ cancel_at_period_end: true, status: "active" })
    expect((await patch({ cancel_at_period_end: true }, 403)).error).toBe("AlreadyCanceledSubscription")
    expect((await patch({ external_product_id: "pro-monthly" }, 403)).error).toBe("AlreadyCanceledSubscription")
    expect(await patch({ cancel_at_period_end: false })).toMatchObject({ ends_at: null, canceled_at: null })
    expect(await patch({ revoke: true })).toMatchObject({ status: "canceled" })
    expect((await patch({ revoke: true }, 403)).error).toBe("AlreadyCanceledSubscription")
    expect((await patch({ cancel_at_period_end: false }, 410)).error).toBe("ResourceUnavailable")
  })

  test("products and meters are those of the config, at 10.00 USD", async () => {
    const products = await list("/v1/products/?catalog_status=live&limit=100", "Product")
    expect(products.map(({ external_id }) => external_id)).toEqual(Object.keys(PRODUCTS))
    expect(products.map(({ prices }) => [prices[0].price_amount, prices[0].price_currency])).toEqual(
      Array(4).fill([1000, "usd"]),
    )
    const [handbook, ...others] = await list("/v1/products/?external_id=handbook", "Product")
    expect([handbook!.is_recurring, handbook!.recurring_interval, others]).toEqual([false, null, []])
    expect(await ask("GET", `/v1/products/${handbook!.id}`, undefined, 200, "Product")).toEqual(handbook!)
    const [meter] = await list("/v1/meters/?external_id=api-calls&catalog_status=live", "Meter")
    expect(meter).toMatchObject({
      filter: { clauses: [{ property: "name", operator: "eq", value: "api-calls" }] },
      aggregation: { func: "sum", property: "amount" },
    })
    const benefits = await list("/v1/benefits/?limit=100", "BenefitFeatureFlag")
    expect(benefits.map(({ external_id }) => external_id)).toEqual(["pro", "team", "handbook"])
    expect(new Set(products.flatMap((product) => product.benefits.map(({ id }: { id: string }) => id)))).toEqual(
      new Set(benefits.map(({ id }) => id)),
    )
    const [endpoint] = await list("/v1/webhooks/endpoints?page=1&limit=100", "WebhookEndpoint")
    expect(endpoint).toMatchObject({ url: `${ORIGIN}/_hamur/polar/webhook`, api_version: "2027-01", enabled: true })
  })

  test("a list is paged, sorted and filtered", async () => {
    for (const id of ["u1", "u2", "u3"]) await app.act("pay", id, "handbook")
    const page = await ask("GET", "/v1/orders/?limit=2&page=2", undefined, 200)
    expect([page.items.length, page.pagination]).toEqual([1, { total_count: 3, max_page: 2 }])
    const oldest = await list("/v1/orders/?sorting=created_at", "Order")
    expect(oldest.map(({ customer }) => customer.external_id)).toEqual(["u1", "u2", "u3"])
    const after = encodeURIComponent(oldest[1]!.created_at)
    expect((await list(`/v1/orders/?created_after=${after}`, "Order")).map(({ id }) => id)).toEqual([oldest[2]!.id])
    await ask("GET", "/v1/orders/?limit=0", undefined, 422, "HTTPValidationError")
  })

  test("usage is counted once for each ID", async () => {
    await app.act("pay", "u1", "handbook")
    const usage = (id: string, amount: number, timestamp = new Date(app.state.now).toISOString()) => ({
      name: "api-calls",
      external_customer_id: "u1",
      external_id: id,
      timestamp,
      metadata: { amount },
    })
    const ingest = (events: unknown[], status = 200, schema: SchemaName = "EventsIngestResponse"): Promise<any> =>
      ask("POST", "/v1/events/ingest", { events }, status, schema)
    expect(await ingest([usage("a", 3), usage("b", 4), usage("a", 3)])).toEqual({ inserted: 2, duplicates: 1 })
    expect(await ingest([usage("b", 4)])).toEqual({ inserted: 0, duplicates: 1 })
    expect(await app.act("usage", "u1", "api-calls")).toBe(7)
    expect(await app.act("usage", "u2", "api-calls")).toBe(0)
    expect((await app.copy())!.meters).toEqual([{ meter: "api-calls", used: 7, included: 0, balance: -7 }])
    const early = usage("c", 1, new Date(app.state.now + 60_000).toISOString())
    const { detail } = await ingest([usage("d", 1), early], 422, "HTTPValidationError")
    expect(detail.map(({ loc, msg }: Row) => [loc.slice(2).join("."), msg])).toEqual([
      ["1.EventCreateCustomer.timestamp", "Value error, Timestamp must be in the past."],
      ["1.EventCreateCustomer.customer_id", "Field required"],
      ["1.EventCreateExternalCustomer.timestamp", "Value error, Timestamp must be in the past."],
    ])
    expect(await app.act("usage", "u1", "api-calls")).toBe(7)
  })

  test("a call or a field it does not know is no answer, and changes nothing", async () => {
    await app.act("pay", "u1", "handbook")
    const before = await readFile(app.file, "utf8")
    const calls: Array<[method: string, path: string, body?: unknown]> = [
      ["GET", "/v1/discounts/"],
      ["GET", "/v1/orders"],
      ["GET", "/v1/orders/?currency=usd"],
      ["POST", "/v1/checkouts/", { external_products: ["handbook"], seats: 3 }],
      ["PUT", "/v1/checkouts/"],
    ]
    for (const [method, path, body] of calls) expect(await app.answer(method, path, body)).toBeUndefined()
    expect(await readFile(app.file, "utf8")).toBe(before)
  })

  test("a refund is listed with its share of the tax, the newest first and by its order", async () => {
    await app.act("pay", "u1", "handbook", { tax: 200 })
    await app.act("refund", "u1", "handbook", { amount: 400 })
    await app.act("refund", "u1", "handbook")
    await app.act("pay", "u2", "handbook")
    await app.act("refund", "u2", "handbook")
    const all = await list("/v1/refunds/", "Refund")
    expect(all.map(({ amount, tax_amount }) => [amount, tax_amount])).toEqual([
      [1000, 0],
      [600, 120],
      [400, 80],
    ])
    const own = await list(`/v1/refunds/?order_id=${all[1]!.order_id}`, "Refund")
    expect(own.map(({ id }) => id)).toEqual([all[1]!.id, all[2]!.id])
  })

  test("fail makes every call fail and leaves access as it was", async () => {
    await app.act("pay", "u1", "handbook")
    await app.act("fail", 503)
    await expect(app.call("GET", "/v1/customers/external/u1/state")).rejects.toMatchObject({ status: 503 })
    expect(await app.benefits()).toEqual(["handbook"])
    await app.act("fail", 402)
    expect(await app.call("POST", "/v1/checkouts/", { body: {} })).toMatchObject({ status: 402, type: "PaymentFailed" })
    await app.act("fail", null)
    expect((await app.call("GET", "/v1/customers/external/u1/state")).ok).toBe(true)
  })
})

describe("the pages", () => {
  const text = async (response: Response, status = 200) => {
    expect(response.status).toBe(status)
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    return response.text()
  }

  test("a checkout is a form without a script that says it is fake", async () => {
    const { id } = await checkout({ return_url: "https://shop.example/pricing" })
    const page = await text(await app.page("checkout", id))
    expect(page).toContain(NOTE)
    expect(page).toContain("10.00 USD each month")
    expect(page).toContain('<label for="email">Email</label>')
    expect(page).toContain('<a href="https://shop.example/pricing">Back</a>')
    expect(page).toContain('<html lang="en">')
    expect(page).not.toMatch(/<script|\son[a-z]+=/)
  })

  test("Decline leaves it open, Pay opens the benefits and goes where the app said", async () => {
    const { id } = await checkout({ external_customer_id: "u1", success_url: RETURN_TO })
    const own = `/_hamur/polar/fake/checkout/${id}`
    const declined = await app.page("checkout", id, { action: "decline", email: "" })
    expect([declined.status, declined.headers.get("location")]).toEqual([303, own])
    expect(await text(await app.page("checkout", id))).toContain("The card was declined")
    expect(await text(await app.page("checkout", id, { action: "pay", email: "nobody" }), 422)).toContain(
      "Enter an email address.",
    )
    expect(await text(await app.page("checkout", id, { action: "pay", email: "ada@example.com" }), 422)).toContain(
      "The domain name example.com does not accept email.",
    )
    expect(app.webhooks).toEqual([])

    const elsewhere = { success_url: "https://evil.example/", return_url: "https://evil.example/" }
    const paid = await app.page("checkout", id, { action: "pay", email: "ada@shop.test", ...elsewhere })
    const location = new URL(paid.headers.get("location")!)
    expect([paid.status, location.origin, location.searchParams.get("id")]).toEqual([303, "https://shop.example", id])
    const token = location.searchParams.get("customer_session_token")!
    expect(await text(await app.page("portal", token))).toContain("Pro monthly")
    expect(await app.benefits()).toEqual(["pro"])
    expect((await ask("GET", `/v1/checkouts/${id}`, undefined, 200, "Checkout")).status).toBe("succeeded")
    const again = await app.page("checkout", id, { action: "pay", email: "ada@shop.test" })
    expect(again.headers.get("location")).toBe(own)
    expect((await stateOf()).active_subscriptions).toHaveLength(1)
  })

  test("a payment is confirmed for as many answers as lag says", async () => {
    const paid = async () => {
      const { id } = await checkout({ external_products: ["handbook"] })
      await app.page("checkout", id, { action: "pay", email: "ada@shop.test" })
      const status = async () => (await ask("GET", `/v1/checkouts/${id}`, undefined, 200, "Checkout")).status
      return [await status(), await status(), await status()]
    }
    expect(await paid()).toEqual(["succeeded", "succeeded", "succeeded"])
    await app.act("lag", { payment: 2 })
    expect(await paid()).toEqual(["confirmed", "confirmed", "succeeded"])
    await app.act("reset")
    expect(await paid()).toEqual(["succeeded", "succeeded", "succeeded"])
  })

  test("what a buyer typed is escaped, and a wrong address of a page is a 404", async () => {
    const { id } = await checkout({ customer_email: '"><script>@x.dev' })
    expect(await text(await app.page("checkout", id))).not.toContain("<script")
    await text(await app.page("checkout", crypto.randomUUID()), 404)
    await text(await app.page("portal", "polar_cst_nope"), 404)
  })

  test("the portal cancels, resumes and pays what is open", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const [{ id: subscription }] = (await stateOf()).active_subscriptions
    const token = last((await portal()).customer_portal_url)
    const press = async (action: string, id = subscription) => {
      const response = await app.page("portal", token, { action, subscription: id })
      expect([response.status, response.headers.get("location")]).toEqual([303, `/_hamur/polar/fake/portal/${token}`])
      return text(await app.page("portal", token))
    }
    const page = await text(await app.page("portal", token))
    for (const part of [NOTE, "Pro monthly", ">Cancel</button>", '<a href="https://shop.example/">Back</a>'])
      expect(page).toContain(part)
    expect(await press("cancel")).toContain(">Resume</button>")
    expect((await app.copy())!.subscriptions[0]!.cancelled).toBe(true)
    expect(await press("resume")).toContain(">Cancel</button>")

    await app.act("failPayment", "u1")
    expect(await text(await app.page("portal", token))).toContain(">Pay</button>")
    await press("pay")
    expect(await app.benefits()).toEqual(["pro"])

    await app.act("pay", "u2", "pro-monthly")
    const [{ id: other }] = (await stateOf("u2")).active_subscriptions
    await press("cancel", other)
    expect((await stateOf("u2")).active_subscriptions[0].cancel_at_period_end).toBe(false)
    app.state.now += 2 * 3_600_000
    await text(await app.page("portal", token), 404)
  })

  test("lie below app.baseURL", async () => {
    await app.close()
    app = await fakeApp({ baseURL: "/shop/" })
    const made = await checkout()
    expect(made.url).toBe(`${ORIGIN}/shop/_hamur/polar/fake/checkout/${made.id}`)
    const declined = await app.page("checkout", made.id, { action: "decline" })
    expect(declined.headers.get("location")).toBe(`/shop/_hamur/polar/fake/checkout/${made.id}`)
  })
})

describe("control", () => {
  test("reset leaves nobody with a benefit, and lets calls and webhooks through", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("holdWebhooks")
    await app.act("fail", 500)
    await app.act("reset")
    expect(await app.benefits()).toEqual([])
    expect(await list("/v1/orders/", "Order")).toEqual([])
    await app.act("pay", "u1", "handbook")
    expect(await app.benefits()).toEqual(["handbook"])
  })

  test("names what is wrong with an argument", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const problem = async (method: string, ...args: unknown[]) => await app.fake.control({ method, args })
    expect(await problem("pay", "u1", "nope")).toEqual({
      problem: {
        subject: "fakePolar.pay: product",
        expected: 'one of polar.products ("pro-monthly", "pro-yearly", "team-monthly", "handbook")',
        shown: '"nope"',
      },
    })
    for (const [method, ...args] of [
      ["pay", "", "handbook"],
      ["renew", "u2"],
      ["refund", "u1", "handbook"],
      ["refund", "u1", "pro-monthly", { revoke: true }],
      ["refund", "u1", "pro-monthly", { amount: 1001 }],
      ["usage", "u1", "nope"],
      ["fail", 200],
      ["pay", "u1", "handbook", { tax: -1 }],
      ["lag", { payment: 1.5 }],
      ["lag", { state: "2" }],
      ["constructor"],
    ] as const)
      expect(await problem(method, ...args)).toHaveProperty("problem")
    expect(await app.fake.control(null)).toHaveProperty("problem")
  })

  test("a broken file starts anew", async () => {
    expect(existsSync(app.file)).toBe(false)
    await app.act("pay", "u1", "handbook")
    await writeFile(app.file, "{")
    await app.act("pay", "u1", "handbook")
    expect(await list("/v1/orders/", "Order")).toHaveLength(1)
  })

  test("calls at once lose nothing", async () => {
    await Promise.all(Array.from({ length: 10 }, (_, index) => app.act("pay", `u${index}`, "handbook")))
    expect(await list("/v1/orders/?limit=100", "Order")).toHaveLength(10)
    expect(await app.benefits("u9")).toEqual(["handbook"])
  })
})
