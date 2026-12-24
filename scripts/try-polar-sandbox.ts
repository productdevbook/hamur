import { POLAR_VERSION } from "../packages/polar/src/polar-fields.ts"

/**
 * Buys, reads and ends one free plan in Polar's sandbox, with the calls and the version of `@hamur/polar`. The product is
 * archived between two runs and the customer is deleted. A payment and its refund need a card on Polar's own page, so they are not here.
 */

const API = "https://sandbox-api.polar.sh"
const PRODUCT = "hamur-free-monthly"
const token = process.env.POLAR_SANDBOX_TOKEN

type Json = Record<string, any>

function fail(message: string): never {
  throw new Error(message)
}

async function call(method: string, path: string, body?: Json, statuses = [200, 201]): Promise<Json> {
  const response = await fetch(API + path, {
    method,
    headers: { authorization: `Bearer ${token}`, "polar-version": POLAR_VERSION, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await response.text()
  // The path of a checkout holds its secret.
  const shown = path.replace(/polar_c_[^/]+/, "…")
  if (!statuses.includes(response.status)) fail(`${method} ${shown} answered ${response.status}: ${text.slice(0, 500)}`)
  if (response.headers.get("polar-version") !== POLAR_VERSION)
    fail(`${method} ${shown} answered as version ${response.headers.get("polar-version")}`)
  return text ? (JSON.parse(text) as Json) : {}
}

async function until<T>(what: string, read: () => Promise<T | undefined>): Promise<T> {
  for (let waited = 0; waited < 90; waited += 3) {
    const found = await read()
    if (found !== undefined) return found
    await Bun.sleep(3000)
  }
  return fail(`${what} did not come within 90 s`)
}

async function run(): Promise<void> {
  const product = (await call("GET", `/v1/products/?external_id=${PRODUCT}`)).items?.[0] as Json | undefined
  if (!product) fail(`The sandbox has no product ${PRODUCT}`)
  const customer = `hamur-watch-${crypto.randomUUID().slice(0, 8)}`
  const state = `/v1/customers/external/${customer}/state`
  await call("PATCH", `/v1/products/${product.id}`, { is_archived: false })
  try {
    await call("POST", "/v1/customers/", { external_id: customer, email: `${customer}@hamur.dev`, name: "Hamur watch" })
    try {
      const checkout = await call("POST", "/v1/checkouts/", {
        external_products: [PRODUCT],
        external_customer_id: customer,
        success_url: "https://hamur.dev/?checkout_id={CHECKOUT_ID}",
      })
      await call("POST", `/v1/checkouts/client/${checkout.client_secret}/confirm`, {})
      const bought = await until("The bought plan", async () =>
        (await call("GET", state)).active_subscriptions.find((plan: Json) => plan.external_product_id === PRODUCT),
      )
      console.log("bought: the state of the customer has the plan")
      await call("PATCH", `/v1/subscriptions/${bought.id}`, { revoke: true })
      await until("The end of the plan", async () =>
        (await call("GET", state)).active_subscriptions.length === 0 ? true : undefined,
      )
      console.log("ended: the state of the customer has no plan")
    } finally {
      await call("DELETE", `/v1/customers/external/${customer}?anonymize=true`, undefined, [204])
    }
  } finally {
    await call("PATCH", `/v1/products/${product.id}`, { is_archived: true })
  }
}

if (token) await run()
else console.log("Skipped: POLAR_SANDBOX_TOKEN is not set")
