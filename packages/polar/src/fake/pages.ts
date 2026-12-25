import { html, readFormData, type HamurEvent } from "hamur/server"
import { isBillable, type Actions } from "./actions.ts"
import { emailProblem } from "./api.ts"
import type { Bodies } from "./bodies.ts"
import { PRICE, titleOf, type Catalog } from "./catalog.ts"
import type { Change, FakeCheckout, FakeData, FakeStore, FakeSubscription } from "./data.ts"

/** Said on every page of the fake; a test looks for it in production builds. */
export const NOTE = "This page is the fake of @hamur/polar: no card is asked for and no money moves."

const STYLE = `body{margin:0;background:#f4f4f5;color:#18181b;font:16px/1.5 system-ui,sans-serif}
main{max-width:26rem;margin:3rem auto;padding:1.5rem;background:#fff;border:1px solid #d4d4d8;border-radius:.75rem}
h1{margin:.5rem 0;font-size:1.5rem}h2{margin:1.5rem 0 .5rem;font-size:1.125rem}
.note{margin:0;padding:.5rem .75rem;background:#fef3c7;border-radius:.5rem}.error{color:#b91c1c}
label,input{display:block;width:100%;box-sizing:border-box}input{margin:.25rem 0 1rem;padding:.5rem;font:inherit}
button{margin:0 .5rem .5rem 0;padding:.5rem 1rem;font:inherit}`

const money = (amount: number) => `${(amount / 100).toFixed(2)} USD`
const day = (time: string) => time.slice(0, 10)

export interface PagesOptions {
  store: FakeStore
  catalog: Catalog
  bodies: Bodies
  actions: Actions
  /** The path of a page, below `app.baseURL`. */
  pathOf(kind: "checkout" | "portal", key: string): string
  /** Waits until the app has answered the webhooks. */
  deliver(): Promise<void>
}

const HEADERS = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" }

const page = (title: string, body: unknown, status = 200) =>
  new Response(
    html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex">
<title>${title} (fake)</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<p class="note" role="note">${NOTE}</p>
${body}
</main>
</body>
</html>
`.value,
    { status, headers: { ...HEADERS, "content-type": "text/html; charset=utf-8" } },
  )

const missing = (what: string) => page("Not found", html`<h1>Not found</h1><p>${what}</p>`, 404)

const goTo = (location: string) => new Response(null, { status: 303, headers: { ...HEADERS, location } })

const each = (interval: string, count = 1): string => `each ${count === 1 ? interval : `${count} ${interval}s`}`
const back = (url: string | null) => url && html`<p><a href="${url}">Back</a></p>`

/** The checkout and the portal as plain forms. Where they lead is what the app gave Polar's API, never what a request says. */
export function createPages({ store, catalog, bodies, actions, pathOf, deliver }: PagesOptions) {
  function checkoutPage(row: FakeCheckout, status: string, problem?: string): Response {
    const name = row.products[0]!
    const { interval, intervalCount } = catalog.held(name)
    const title = titleOf(name)
    const price = html`<h1>${title}</h1><p>${money(PRICE * (row.quantity ?? 1))}${interval && ` ${each(interval, intervalCount)}`}</p>`
    if (row.paid) return page(title, html`${price}<p role="status">Paid.</p>${back(row.successUrl ?? row.returnUrl)}`)
    if (status === "expired")
      return page(title, html`${price}<p role="status">This checkout is over 24 hours old.</p>${back(row.returnUrl)}`)
    const said = problem ?? (row.declined ? "The card was declined. Try again." : undefined)
    return page(
      title,
      html`${price}
${said && html`<p class="error" role="alert">${said}</p>`}
<form method="post">
<label for="email">Email</label>
<input id="email" name="email" type="email" autocomplete="email" required value="${row.email ?? ""}"${row.customer === null ? "" : html` readonly`}>
<button name="action" value="pay">Pay</button>
<button name="action" value="decline" formnovalidate>Decline</button>
</form>
${back(row.returnUrl)}`,
      problem === undefined ? 200 : 422,
    )
  }

  /** Pays the checkout; what is wrong with it, or `undefined`. */
  function pay(change: Change, row: FakeCheckout, email: string): string | undefined {
    const customers = change.data.customers.filter(({ deletedAt }) => deletedAt === null)
    let customer = customers.find(({ id }) => id === row.customer)
    if (row.customer !== null) {
      if (!customer) return "This customer is deleted."
    } else {
      const problem = emailProblem(email)
      if (problem) return problem.reason ?? "Enter an email address."
      const externalId = row.externalCustomerId
      // Without a customer who has the ID, Polar sells to the one who has the email address, and the ID is lost.
      customer =
        customers.find((held) => externalId !== null && held.externalId === externalId) ??
        customers.find((held) => held.email.toLowerCase() === email.toLowerCase())
      if (!customer) {
        customer = actions.addCustomer(change, { externalId, email, name: row.name })
        actions.sendState(change, customer)
      }
    }
    Object.assign(row, {
      customer: customer.id,
      email: customer.email,
      paid: true,
      confirming: change.data.lag.payment,
      declined: false,
    })
    actions.buy(change, customer, catalog.held(row.products[0]!), { checkout: row })
    return undefined
  }

  /** The app's address for a buyer who paid, with a login to the portal beside the app's own query, as Polar gives one. */
  function returnTo(change: Change, { successUrl, customer, returnUrl }: FakeCheckout): string | undefined {
    if (successUrl === null) return undefined
    const url = new URL(successUrl)
    url.searchParams.append("customer_session_token", actions.openSession(change, customer!, returnUrl).token)
    return url.href
  }

  async function checkout(event: HamurEvent, id: string): Promise<Response> {
    const form = event.request.method === "POST" ? await readFormData(event) : undefined
    const action = form?.get("action")
    const answer = await store.change((change) => {
      const row = change.data.checkouts.find((held) => held.id === id)
      if (!row) return missing("There is no such checkout.")
      const status = bodies.checkoutStatus(row, change.now())
      if (!form) return checkoutPage(row, status)
      if (status !== "open") return goTo(pathOf("checkout", id))
      if (action === "decline") row.declined = true
      if (action !== "pay") return goTo(pathOf("checkout", id))
      const problem = pay(change, row, String(form.get("email") ?? "").trim())
      if (problem !== undefined) return checkoutPage(row, status, problem)
      return goTo(returnTo(change, row) ?? pathOf("checkout", id))
    })
    if (form) await deliver()
    return answer
  }

  function subscriptionPart(row: FakeSubscription) {
    const title = titleOf(row.product)
    const says =
      row.status === "paused"
        ? "Paused."
        : row.pauseAtPeriodEnd
          ? "Pauses at the end of the period."
          : row.status === "trial_ended"
            ? "The trial ended without a card."
            : row.status === "past_due" || row.status === "unpaid"
              ? "The last payment failed."
              : row.cancelAtPeriodEnd
                ? `Cancelled. It ends on ${day(row.periodEnd)}.`
                : `${money(PRICE * (row.quantity ?? 1))} ${each(row.interval, row.intervalCount)}. It renews on ${day(row.periodEnd)}.`
    const button = (action: string, label: string) =>
      html`<button name="action" value="${action}" aria-describedby="${row.id}">${label}</button>`
    return html`<h2 id="${row.id}">${title}</h2>
<p>${says}</p>
<form method="post">
<input type="hidden" name="subscription" value="${row.id}">
${row.status === "trial_ended" && button("pay", "Add a card")}
${(row.status === "unpaid" || row.status === "past_due") && button("pay", "Pay")}
${row.cancelAtPeriodEnd ? button("resume", "Resume") : button("cancel", "Cancel")}
</form>`
  }

  function portalPage(data: FakeData, customer: string, returnUrl: string | null): Response {
    const subscriptions = data.subscriptions.filter((row) => row.customer === customer && isBillable(row))
    const orders = data.orders.filter((row) => row.customer === customer)
    return page(
      "Billing",
      html`<h1>Billing</h1>
${subscriptions.length ? subscriptions.map(subscriptionPart) : html`<p>There is no subscription.</p>`}
<h2>Orders</h2>
<ul>${orders.map((row) => html`<li>${day(row.createdAt)}: ${titleOf(row.product)}, ${money(row.amount)}, ${bodies.order(data, row).status.replace("_", " ")}</li>`)}</ul>
${back(returnUrl)}`,
    )
  }

  async function portal(event: HamurEvent, token: string): Promise<Response> {
    const form = event.request.method === "POST" ? await readFormData(event) : undefined
    const answer = await store.change((change) => {
      const session = change.data.sessions.find((held) => held.token === token)
      if (!session || session.expiresAt <= change.now())
        return missing("This portal link is wrong or over an hour old. Open the portal from the app again.")
      if (session.member) return page("Benefits", html`<h1>Benefits</h1>${back(session.returnUrl)}`)
      if (!form) return portalPage(change.data, session.customer, session.returnUrl)
      const row = change.data.subscriptions.find(
        (held) => held.id === form.get("subscription") && held.customer === session.customer && isBillable(held),
      )
      const action = form.get("action")
      if (
        row &&
        action === "pay" &&
        (row.status === "unpaid" || row.status === "past_due" || row.status === "trial_ended")
      )
        actions.payOpen(change, row)
      if (row && action === "cancel" && !row.cancelAtPeriodEnd) {
        if (row.status === "trial_ended" || row.status === "paused") actions.cancelNow(change, row)
        else actions.cancelAtEnd(change, row)
      }
      if (row && action === "resume" && row.cancelAtPeriodEnd) actions.resume(change, row)
      return goTo(pathOf("portal", token))
    })
    if (form) await deliver()
    return answer
  }

  function invoice(event: HamurEvent, key: string) {
    return store.change((change) => {
      const row = change.data.orders.find((o) => o.invoice?.token === key)
      if (event.request.method !== "GET" || !row?.invoice || row.invoice.expires <= change.now())
        return missing("Open the invoice from the app again.")
      const order = bodies.order(change.data, row)
      return page(
        "Invoice",
        html`<h1>Invoice ${order.invoice_number}</h1><p>${titleOf(row.product)}, ${money(order.total_amount)}</p>`,
      )
    })
  }
  function download(event: HamurEvent, key: string) {
    return store.change((change) => {
      const file = change.data.files?.find((f) => f.signed?.token === key)
      if (event.request.method !== "GET" || !file?.signed || file.signed.expires <= change.now())
        return missing("Open the file from the app again.")
      const name = encodeURIComponent(file.name).replaceAll("'", "%27")
      return new Response(file.text, {
        headers: {
          ...HEADERS,
          "content-type": "text/plain; charset=utf-8",
          "content-disposition": "attachment; filename*=UTF-8''" + name,
        },
      })
    })
  }
  return { checkout, portal, invoice, download }
}
