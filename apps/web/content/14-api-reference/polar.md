# `@hamur/polar`

The first-party module for payments with [Polar](https://polar.sh). It has the options, the types, the database tables, a client of Polar's API, the webhook that keeps a copy of what each customer has, the functions that ask that copy what a customer may open, the products with their prices, the checkout, the customer portal, the change of a plan, the count of usage, purchases without an account, the deletion of a customer, the events that tell the app of payments and access, the task that puts lost webhooks right, the commands that compare Polar with the options and fill the copy, and a fake Polar for `hamur dev` and tests, with a tab of the devtools to drive it. The guide is [Payments with Polar](/polar). Add it to `use` with `db()` and `auth()`, and pass its options to its call, `polar({ … })`.

```ts
// hamur.config.ts
import auth from "@hamur/auth"
import db from "@hamur/db"
import polar from "@hamur/polar"
import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  use: [
    db(),
    auth(),
    polar({
      products: { "pro-monthly": { interval: "month", benefits: ["pro"] } },
      accessToken: env("POLAR_ACCESS_TOKEN"),
      webhookSecret: env("POLAR_WEBHOOK_SECRET"),
    }),
  ],
  site: { url: "https://acme.dev" },
}))
```

### `default`

The module, as `defineModule({ meta: { name: "polar" } })`. Its setup checks the options (a wrong value is an error naming the key, such as `polar.server must be "production", "sandbox" or "fake" (got "test")`), adds its seven tables to the `default` connection of `@hamur/db` under the namespace `polar`, adds the task [`polar:sync`](#polarsync), and refuses `@hamur/polar/server` in client code.

It needs `db()` in `use`: `@hamur/polar needs db() in use: what a customer may open is kept in your database`. It also needs `auth()` or `polar.customer`: `@hamur/polar does not know who is buying: add auth() to use, or name a file in polar.customer`. `accessToken` and `webhookSecret` must be `env("NAME")`: `polar.accessToken must be env("NAME"); a secret in the config file ends up in the repository`.

Without `server`, a build talks to `"production"`, and `hamur dev` uses `"fake"`, which needs no variable and no account. A build made with `HAMUR_TEST_BUILD=1` always uses the fake. `hamur dev` refuses `"production"`, and a build refuses `"fake"`, the `static` preset and an app without `site.url` (or `HAMUR_SITE_URL`). A production build with `"sandbox"` warns: `polar.server is "sandbox" in a production build: no payment is real`. A path of `polar.redirect` that no page has warns too.

### The fake

With `"fake"` the module plays Polar in the app's own process. It sells the products of the options, each at 10.00 USD, answers the calls of [`polarRequest`](#polarrequest) with the statuses and the fields of API version `2027-01`, and sends signed webhooks to the app's own [webhook address](#the-webhook), so an app does in `hamur dev` what it does with Polar. Its data is in `.hamur/polar/fake.json`; without the file it starts with no customers.

The `url` of a checkout and the `customer_portal_url` of a customer session are pages of the fake, plain forms that work without JavaScript and say that no money moves. A checkout has **Pay**, **Decline** and **Back**; the portal has **Cancel**, **Resume**, and **Pay** for a subscription whose payment failed. They lead only to the `success_url` and the `return_url` that the app sent. As Polar does, the fake adds a `customer_session_token` to the `success_url` of a buyer who paid: it opens the portal, so keep the query of that address out of logs.

- A webhook that the app does not answer with a 2xx is kept, and sent again with the next one.
- Use `fakePolar.answer` for operations the fake does not implement. An unanswered call gives a 503 naming the method, path and test helper.
- An email address whose domain takes no mail is a 422, as it is at Polar: `example.com`, `example.net`, `example.org`, a name without a period such as `localhost`, and all below `.example`, `.invalid` and `.localhost`. An address below `.test` works in the fake alone.
- A checkout with an `external_customer_id` that no customer has is sold to the customer who has the email address, if there is one, and the ID is lost. `POST /v1/customers/` before the checkout makes sure of the ID, and is a 422 for an address that is taken.
- The checkout offers no discounts or trials. Use `fakePolar.endTrial` to test a trial that ended without a card. An order has a tax only where [`fakePolar.pay`](#fakepolar-fakepolar) gives it one, and time does not pass: a subscription is renewed by [`fakePolar`](#fakepolar-fakepolar) or in the [tab of the devtools](#the-devtools-tab).

A production build has no part of the fake, and no option, variable or header turns it on there.

### The devtools tab

`hamur dev` adds a **Polar** tab to the [devtools](/devtools). With the fake it shows the last 50 customers with the benefits the app knows of, their subscriptions and their orders, and does to one of them what a bank, time or you would do at Polar:

- a subscription: **Renew**, **Fail the payment**, **End the period** and **Revoke**;
- an order: **Refund**, and for a one-time product **Refund and revoke**;
- the webhooks: **Hold webhooks** keeps them back, and **Let them go** and **Let them go reversed** send what waits. The last 50 webhooks are there with the status and with what the app did with each, and **Send again** sends one once more.

A benefit that Polar has and the app has not heard of stands beside the ones the app knows, so a page that stays closed while webhooks are held says why.

With `server: "sandbox"` the tab shows the app's copy and the webhooks that came, and changes nothing. It shows no email address, no token and no secret; an ID that is an address is shortened to `a…@…`. A build has no part of it.

### `polar:sync`

A task of the module that runs every 5 minutes, beside the app's own tasks of that schedule, so a webhook that never comes makes the app late and not wrong. Each run

- reads the buyer of a checkout that began 15 minutes ago, so one who paid and closed the browser gets in within about 20 minutes. A buyer who waits and another customer are read in turn, at most 100 of each a run;
- reads the buyer of an order that was paid or refunded, 2 minutes after its webhook, since the webhook with what they have may be lost;
- reads the other customers that are due, those due the longest first: a day after the last state, an hour after a period, a trial or a cancelled subscription ends, 2 minutes after a benefit that was gone is back, since Polar may answer with an old state for some seconds, and for 30 days after a customer lost everything, since a card that failed may still be charged;
- reads, once an hour, the orders of the last 3 days and tells of those no webhook told of, none older than the module's first run;
- reads, once an hour, the refunds since the last look and tells of those no webhook told of, however old the order is;
- warns once of an order that was paid 10 minutes ago and opened nothing: `order 7c0a1f0e… of "pro-monthly" is paid and Polar has granted none of its benefits (pro). Check the product benefits, seat assignment and connected accounts in Polar`;
- sends the [usage](#trackusage) that is not sent yet, and deletes at Polar the [customers you deleted](#deletecustomer) that it still has;
- looks once an hour at the checkouts that a deleted customer had open, until each is paid, expired or gone, and cancels what they began;
- tells the [events](#events) that were not told;
- once a day, reads the products of the options, and deletes the rows of events told 100 days ago, of customers deleted 100 days ago and of the checkouts of guests that expired then, and the counts of [guests](#a-guest) that are over.

An answer that does not say what a customer has changes nothing: after a 401, a 403, a 5xx or a timeout everyone keeps the access they have. A customer or an order that Polar does not answer for, or whose answer cannot be read, is asked about again an hour later, after those who are due by then, and the run goes on with the others. After three customers in a row without an answer the run reads no more of them, and after three orders no more orders; after a 429 it asks Polar nothing more. It then does what needs no answer, and a later run goes on where it stopped, so every customer has a turn. The access token needs the scopes `customers:read`, `orders:read`, `refunds:read` and `products:read`, `events:write` for usage, and `customers:write`, `checkouts:read`, `subscriptions:read` and `subscriptions:write` for a deletion. Two processes that run it at once share the work.

With the payload `{ all: true }` it first lists every customer of Polar, those with a subscription before the others, so that a new or empty database learns who has access. A run lists at most 1,000 customers and reads at most 100 that are due; the scheduled runs after it go on until all are read, so give the payload once: a run with it after the list is done lists and reads everyone again. What a customer had before the app knew them is no news, so no `polar.access.granted` is told of it. [`hamur polar sync --all`](/cli#hamur-polar) does the same from a terminal, without the wait between the runs. On Cloudflare D1, which the terminal cannot open, post to the task through [`tasks.http`](/tasks): `POST /_hamur/tasks/polar:sync` with `{ "payload": { "all": true } }`.

On a preset without [scheduled tasks](/tasks) nothing runs it: call it from a scheduler of your own, `runTask("polar:sync")`. Without it an event whose listener failed is not told again, and `polar.access.revoked` waits for the next state of the customer.

The event of a payment that Polar took on a retry, more than 3 days after it made the order, is missing when its webhook is lost too; the access is right.

### `PolarConfig`, `PolarProduct`, `PolarInterval`, `PolarServer`

```ts
interface PolarConfig {
  products: Record<string, PolarProduct> // by the product's external ID in Polar
  meters?: string[] // external IDs
  server?: PolarServer
  accessToken?: EnvRef
  webhookSecret?: EnvRef // one secret, or a comma-separated list
  customer?: string // the path of a file, default the signed-in user of auth()
  redirect?: { pricing?: string; account?: string } // default "/pricing" and "/account"
}
interface PolarProduct {
  benefits: string[] // external IDs, may be empty
  per?: "seat" | "unit"
  interval?: PolarInterval // set for a subscription
  intervalCount?: number // every how many intervals it is paid, 3 with "month" for a quarter; default 1
}
type PolarInterval = "day" | "week" | "month" | "year"
type PolarServer = "production" | "sandbox" | "fake"
```

### `ProductName`, `BenefitName`, `MeterName`

The names of the app's products, of their benefits and of its meters, as unions of strings, so a misspelt name is a type error. An app without meters has no meter name.

### `PolarOrderPaid`, `PolarOrderRefunded`, `PolarAccessGranted`, `PolarAccessRevoked`

The payloads of the [events](#events). Amounts are in the smallest unit of the currency.

```ts
interface PolarOrderPaid {
  customer: string | null // the app's ID; null for a guest and for a deleted customer
  order: string // Polar's ID of the order
  product: ProductName
  amount: number // with the tax
  tax: number
  currency: string
  reason: string // "purchase", "subscription_create", "subscription_cycle" for a renewal, or another of Polar's
  subscription: string | null // Polar's ID; null for a one-time purchase
  quantity: number | null // seats or units bought
  duplicateOf: string | null // earlier order covering this purchase
  paidAt: string // ISO 8601, the webhook time or when sync first saw the paid order
}
interface PolarOrderRefunded {
  customer: string | null
  order: string
  product: ProductName
  refunded: number // all that was given back so far, with its tax
  currency: string
  full: boolean // nothing of the payment is left
}
interface PolarAccessGranted {
  member: string | null
  customer: string
  benefit: BenefitName
}
interface PolarAccessRevoked {
  member: string | null
  customer: string
  benefit: BenefitName
}
```

### `PolarOrderDisputed`, `DisputeStatus`

```ts
type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
interface PolarOrderDisputed {
  customer: string | null
  order: string
  product: ProductName
  dispute: string
  status: DisputeStatus
  amount: number // including tax
  tax: number
  currency: string
  reason: string | null
  answerBy: string | null // ISO timestamp if a response is due
}
```

With `disputes:read`, sync checks hourly for new disputes and daily for updates to open ones. Without that scope sync logs HAMUR_E7215 once a day and continues its other work. It can recover the current status but cannot reconstruct missed intermediate statuses. HAMUR_W7239 warns when evidence is due. Submit it in the Polar dashboard.

Access follows Polar's state. An open dispute alone leaves access in place. Losing a dispute or preventing a chargeback ends the purchase. Winning keeps the benefits and a subscription ends with its period.

### `HamurPolar`

The interface behind the three names. Typegen fills it in from the options, in `.hamur/types/polar.d.ts`; an app never writes to it.

### The webhook

The module answers `POST /_hamur/polar/webhook` below `app.baseURL`, before the steps of the app's own `server/index.ts`, so a `requireUser` on `/**` does not turn Polar away. Make an endpoint for that address in Polar with the format `raw`, the API version `2027-01` and the events `customer.state_changed`, `customer.deleted`, `product.created`, `product.updated`, `order.paid`, `order.refunded`, `dispute.created` and `dispute.updated`, and put its secret in the variable of `polar.webhookSecret`. [`hamur polar check --prod`](/cli#hamur-polar) says whether it is right. To change a secret without losing a webhook, put the new one beside the old one with a comma between them, up to eight.

A webhook is Polar's when one of the secrets signed its ID, its time and its bytes ([Standard Webhooks](https://www.standardwebhooks.com)), and its time is at most 5 minutes from the server's.

| Answer | When                                                                                                                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 202    | what it says is stored, or there was nothing to store: an older state than the copy, a guest or a deleted customer the copy does not have, an event the module does not use        |
| 403    | no secret signed it, or it is too old. The log says `refused a webhook: it is 412 s old` or `refused a webhook: no secret of polar.webhookSecret signed it`, at most once a minute |
| 413    | the signing headers passed the initial check and the body is over 8 MiB                                                                                                            |
| 500    | the database failed or the payload could not be read; Polar sends it again                                                                                                         |
| 503    | the variable of `polar.webhookSecret` is not set                                                                                                                                   |

The copy is one row of `polar_customers` for each customer: the external IDs of the granted benefits, the subscriptions and the meters, with the time Polar gave them and Polar's own ID of the customer, and never a name, an email or an address. A state is stored only when it is later than the one there, so webhooks that come twice, late, in another order or at once end in the same row: that of the latest state. For a second or two it can go back to a state a little older, since Polar may send one with a later time. A customer deleted in Polar has nothing from then on, and what Polar still says of them does not count for a new customer with the same external ID.

A product webhook changes the row of `polar_products` that [`getProducts`](#getproducts) reads. An order webhook marks the checkout it came from as paid, and as open to buy again once the whole order is refunded. The [events](#events) of a state or an order are rows of `polar_events` before the 202, and their listeners run after it.

An endpoint with another API version sends other fields. The module then reads the customer, the product or the order from Polar, stores that and warns: `the webhook endpoint sends API version 2026-10 and @hamur/polar reads 2027-01; the customer was read from Polar instead. Run hamur polar check`.

The log names a webhook's type, its ID and what was done, and never its body.

### Events

The module declares five [app events](/events), so code that sends a receipt or ships a book is a listener and not a part of the webhook:

| Event                  | Payload                                                                                          | Told                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `polar.order.paid`     | [`PolarOrderPaid`](#polarorderpaid-polarorderrefunded-polaraccessgranted-polaraccessrevoked)     | for each paid order, a renewal and an order of 0 too; `reason` tells a first purchase from a renewal                         |
| `polar.order.disputed` | [`PolarOrderDisputed`](#polarorderdisputed-disputestatus)                                        | once per observed dispute status on a configured product                                                                     |
| `polar.order.refunded` | [`PolarOrderRefunded`](#polarorderpaid-polarorderrefunded-polaraccessgranted-polaraccessrevoked) | each time the sum that was given back grows                                                                                  |
| `polar.access.granted` | [`PolarAccessGranted`](#polarorderpaid-polarorderrefunded-polaraccessgranted-polaraccessrevoked) | when a customer has a benefit they did not have, whatever gave it                                                            |
| `polar.access.revoked` | [`PolarAccessRevoked`](#polarorderpaid-polarorderrefunded-polaraccessgranted-polaraccessrevoked) | when a benefit has been gone for 2 minutes. Polar can take one away and give it back seconds later, which is not told at all |

```ts
// server/listeners/ship-handbook.ts
import { defineListener } from "hamur/server"

export default defineListener({
  on: "polar.order.paid",
  async run({ order, product, customer }) {
    if (product === "handbook") await ship({ key: order, customer })
  },
})
```

- **At least once.** An event is told until its listeners are done: one that throws, or a process that stops, has it told again by [`polar:sync`](#polarsync) after 5 minutes. A listener that must act once uses `order` as its key, as above. One event has one row, however often Polar sends it, and of several processes one tells it.
- **A listener has 5 minutes.** After that the log says so and the event is told again, also while the listener still runs. One that may need longer sets `queue: true`.
- **Access is told as it is.** An event of access that is told late, and is no longer true by then, is not told. Two can still cross, so a listener that keeps a flag of its own asks [`hasAccess({ customer }, benefit)`](#hasaccess) and stores the answer, whichever of the two events it got.
- **In no order.** Polar's webhooks may come late, so a refund can be told before the payment, and of two refunds the larger `refunded` is the later one.
- An order for a product, or a benefit, that the options do not list tells nothing: it is of another app in the same organization.
- `hasAccess` follows a lost benefit at once; only the event waits 2 minutes. With the fake it does not wait.
- A refund says that money went back, not that access ended: that is `polar.access.revoked`.

The row keeps the payload until the event is told, and then only its ID. The log names the event and the order when a listener throws, and never the customer.

## `@hamur/polar/server`

### `hasAccess`

```ts
function hasAccess(who: Who, benefit: BenefitName): Promise<boolean>
```

Whether the customer may use `benefit`, out of the copy in the app's database and never by a call to Polar. The copy is read once for an event, however often `hasAccess` and `getBilling` ask; on an open WebSocket each question reads it, and in a GraphQL subscription each event does, so what a customer gains or loses counts at once. It is `false` without a customer, and for one whose row came from another server than `polar.server` names.

```ts
import { hasAccess } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const exportReport = defineHandler({
  method: "GET",
  handler: async (_, { event }) => ({ watermark: !(await hasAccess(event, "pro")) }),
})
```

A name that no product lists is an error, not a `false`: `hasAccess: "por" is not in the benefits of polar.products (pro, handbook)`.

An answer that asked for an event is `private, no-store`, and a cached handler or page that asks stores nothing. A prerendered page cannot ask: its file is for everyone.

### `Who`

```ts
type Who = HamurEvent | { customer: string; member?: string }
```

For an event, the customer is what the file of `polar.customer` returns, and without one the user of the `@hamur/auth` session or of the access token. The user's `id` is the customer's external ID in Polar unless you [linked a customer of another app](#a-customer-of-another-app). A number becomes a string. A user without an `id` is an error. `{ customer }` names one where no request asks, such as in a task. An ID alone is a type error, so one out of a request body is not passed by accident.

Team and user IDs share one namespace. They must never coincide. For example, have `polar.customer` return `team:42` for team 42 and `42` for user 42. A person paying for themselves can omit `member`.

With a team, have the file return `{ id, email, member: { id, email, emailVerified }, pays }`. Use the team's ID and billing address outside `member` and the signed-in person's details inside it. Give member IDs the same app prefix as customer IDs when sharing an organization. `pays` must be a boolean. With `false`, checkout and plan changes throw a 403 and billing shows access without the team's money.

- A person gets their own purchases and seats they hold, even when someone else pays.
- With `member`, access is limited to this team's flat plans and this person's seats in the team. In a task, pass `{ customer: teamId, member: userId }`. Without `member` the question is about the customer as a person.
- With any `per: "seat"` product, the module checks each new grant's purchase when storing it. Even a flat plan names a member. Until Polar answers, a new grant opens only for that member. Previous grants stay open during the first check. The module retries through `polar:sync`. Access events carry the member's app ID once known and the purchase confirmed, or `null` for customer access.
- Without any such product, every grant opens for the customer as before. Keep a seat product configured as long as people hold seats. A fresh product response from Polar warns with HAMUR_W7232 when the price and config disagree.

### `getBilling`

```ts
function getBilling(who: Who): Promise<Billing>
```

What the customer has, out of the same copy; empty without a customer.

### `Billing`

```ts
interface Billing {
  access: BenefitName[]
  subscriptions: Array<{
    id: string
    product: ProductName | null // null: a product the config does not list
    status: "active" | "trialing"
    amount: number // in the smallest unit of the currency
    currency: string
    interval: PolarInterval
    quantity: number | null // seats or units
    intervalCount: number | null // out of the config; null if the product is unlisted or its interval differs
    renewsAt: string | null // expected renewal, null once cancelled
    endsAt: string | null
    trialEndsAt: string | null
  }>
  meters: Partial<Record<MeterName, { used: number; included: number; balance: number }>>
  activating: ProductName[] // paid, and Polar has not granted yet
}
```

Polar’s customer state gives the end of the current period but omits scheduled pauses. `renewsAt` can therefore show a date even when the subscription will pause then. Show it as the end of the period on the account page.

A Polar organization may serve several apps, so a benefit or a meter that the options do not list is left out. A subscription to a product that the options do not list stays, with `product: null`, so look for one with a `product` before you call [`changePlan`](#changeplan). A subscription whose payment failed is not in `subscriptions`; `access` keeps its benefits for as long as Polar does. `activating` names what was paid in the last hour through [`startCheckout`](#startcheckout) and has a benefit that is not granted yet.

### `refreshBilling`

```ts
function refreshBilling(who: Who): Promise<Billing>
```

Reads the customer from Polar, stores that and answers it, for a page that cannot wait for the webhook. Polar is asked at most once in 5 seconds for one customer; a call between answers from the copy, and so does one within 5 seconds of a stored state. When Polar cannot be asked it throws as [`polarRequest`](#polarrequest) does, and the copy stays.

### `getProducts`

```ts
function getProducts(): Promise<Product[]>
```

The products of the options, in their order, with what Polar says of each, for a pricing page. They come out of the database: the first call asks Polar for products with no row and for subscriptions copied before the database held `intervalCount`, all in one request, and [the webhook](#the-webhook) changes a row when the product changes. The price a buyer pays is the one the checkout shows.

```ts
export const listPrices = defineHandler({ method: "GET", handler: () => getProducts() })
```

Archived products stay out of the list. A name with no current product in Polar is an error that says how to correct it: `Polar's sandbox has no product "pro-monthly" on sale; give one that external ID: polar products update <id> --data '{"external_id":"pro-monthly"}'`. The access token needs the scope `products:read`.

### `Product`

```ts
interface Product {
  name: ProductName // the key in polar.products
  title: string
  description: string | null
  interval: PolarInterval | null // null for a one-time purchase
  intervalCount: number | null // 3 with "month" for a quarter; null for a one-time purchase
  trialDays: number | null // null without a trial
  prices: Array<{ amount: number; currency: string }>
  per: "seat" | "unit" | null
  least: number | null
  most: number | null
  tierCurrency: string | null
  tiering: "volume" | "graduated" | null
  tiers: Array<{ upTo: number | null; amount: number }>
  price: { amount: number; currency: string } | null // in the smallest unit of the currency
}
```

For one positive fixed price, `price` gives its amount and currency. With several currencies choose from `prices` instead. Archived prices are ignored. For a counted product `price` can be a fixed part in addition to the tiers. A custom price or a fixed fee with metered usage has no fixed total here.

`least` and `most` bound the count. A null maximum has no limit. Each tier’s `amount` is per seat or unit in the smallest unit of `tierCurrency`, possibly fractional. `upTo` is inclusive, or null for the rest. Volume pricing applies one rate to the whole count. Graduated pricing applies each rate to its range. When there are several tier schedules, no single schedule is shown. Polar calculates the charge.

A month of trial counts as 30 days and a year as 365. To limit each customer to one trial across all your products, turn on **Settings → Subscriptions → Prevent trial abuse** in Polar.

### `startCheckout`

```ts
function startCheckout(
  event: HamurEvent,
  product: ProductName,
  options?: CheckoutOptions,
): Promise<HamurRedirect | ActionFailure<CheckoutFailure>>
```

Sends the visitor to Polar's checkout for one product. Return its answer from a handler that a form posts to; the form works without JavaScript too.

```ts
// server/billing.ts
import { startCheckout } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const buyPro = defineHandler({
  method: "POST",
  handler: (_, { event }) => startCheckout(event, "pro-monthly", { back: "/pricing" }),
})
```

The buyer is the customer of the event, as for [`Who`](#who); without one it throws a 401, unless the call sells to [a guest](#a-guest), and so it does for a customer you [deleted](#deletecustomer). Polar gets their ID, the email and the name when the user or the file of `polar.customer` has them, and the visitor's address when it is a public one. The access token needs the scopes `checkouts:write`, `checkouts:read`, `subscriptions:read`, `customers:read` and `customers:write`.

Before a checkout is made, the buyer is made a customer in Polar with their ID and email, unless Polar has that ID. Without this Polar would sell to whichever customer has the email address. So a buyer needs an address of their own: from the user, or from the file of `polar.customer`. When the app has another address than Polar, Polar's customer gets the app's.

An address without `emailVerified` is one the app vouches for: an app where anyone can sign up with any address must say `emailVerified: false` until it is confirmed, or a buyer can take the address of someone else. With `@hamur/auth` the user is what your app puts in the session, so put it there, and again when the address is [confirmed](/auth#sign-in-links-and-verified-addresses):

```ts
await setUserSession(event, { user: { id: user.id, email: user.email, emailVerified: user.emailVerified } })
```

A file of `polar.customer` returns `{ id, email, emailVerified, name }`, of which only `id` is needed.

A customer has one open checkout for a product. A second click, a second tab and another instance get the same address, with the options of the first call except that a new quantity updates the open checkout, until the checkout is paid, fails, expires after 24 hours or is that of a customer deleted in Polar. When Polar cannot be asked it throws as [`polarRequest`](#polarrequest) does.

### `CheckoutOptions`

```ts
interface CheckoutOptions {
  quantity?: number
  to?: string // the page after the payment, default polar.redirect.account
  back?: string // the page of a buyer who does not pay, default polar.redirect.pricing
  trial?: false // sells without the product's trial
  discount?: string // the ID of a discount in Polar
  metadata?: Record<string, string | number | boolean>
  additional?: boolean | "elsewhere" // sells beside what the customer has, or only beside a subscription of the reason `elsewhere`
  guest?: boolean // sells to a visitor without a customer too
  seat?: false // leave the first seat free
}
```

`to` and `back` are paths of the app without `app.baseURL`. Another address is an error, so one out of a query leads nowhere else: `startCheckout: to must be a path of the app, such as "/account" (got "https://evil.example/")`.

A seat product requires a signed-in buyer (HAMUR_E7231). The first seat goes to the member, or to the customer in a personal app. The return, the payment webhook and `polar:sync` try the assignment. If no seat is free or the member cannot receive it, assignment stops with HAMUR_W7234. Check the address and assign the seat in Polar. When Polar limits requests the product stays in `activating` while the buyer waits. Only the grant gives access. A second click for a different seat holder or while assignment is pending returns `busy`. An existing invitation for the same buyer finishes assignment, so a one-time seat product can be bought again even before the buyer accepts. Seat purchases do not count as duplicates.

### A guest

With `guest: true` a visitor who is not signed in gets a checkout too, and Polar asks for their email address. Someone who is signed in buys as without it.

```ts
export const buyBook = defineHandler({
  method: "POST",
  handler: (_, { event }) => startCheckout(event, "handbook", { guest: true, to: "/thanks" }),
})
```

The app has no customer for a guest: `hasAccess` is `false`, and `polar.order.paid` comes with `customer: null`. Polar sends the receipt and the login to its portal to the address. When they sign up later, [`claimPurchases`](#claimpurchases) gives them what they bought. A guest who enters the address of a customer you already have buys for that customer.

Each call makes a checkout of its own, so one address opens at most 10 in each minute of the clock, an IPv6 one counted with its /64; the next one is a 429 with `Retry-After`. The count is a row of `polar_guests` in the app's database, one for all handlers and all instances and apart from every [`rateLimit`](/api-reference/server#ratelimit-ratelimitoptions-ratelimitkey) of the app. The row has a hash of the address made with the access token, never the address, and `polar:sync` deletes it within about a day. Visitors whose address the server does not know are counted as one. Give `to` a page that is open to everyone.

### `CheckoutFailure`

```ts
type CheckoutFailure =
  | { reason: "quantity"; least: number; most: number | null }
  | { reason: "subscribed" | "unpaid"; product: ProductName }
  | { reason: "elsewhere" | "owned" | "busy" | "discount" }
  | { reason: "email"; problem: "missing" | "unverified" | "refused" | "taken" }
```

When the quantity is outside the price range, `quantity` gives the limits. A one-time counted product can be bought again. A flat product with a quantity throws HAMUR_E7237.

The data of the `fail(409)` that `startCheckout` returns when it sells nothing:

| `reason`     | When                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subscribed` | the product is a subscription and the customer has one, of `product`                                                                                                                                                                                                                                                                                                                                                                                            |
| `unpaid`     | the product is a subscription and the customer has one of `product` whose payment failed, that is paused or whose trial ended without a card. Send them to [`openPortal`](#openportal)                                                                                                                                                                                                                                                                          |
| `elsewhere`  | the product is a subscription and the customer has one, paid or not, of a product that `polar.products` does not list, such as one of another app of your organization. If your organization allows several subscriptions, sell this one with `additional: "elsewhere"`. For a plan of your own that you sell no more, put it back in `polar.products` and move them with [`changePlan`](#changeplan)                                                           |
| `owned`      | every benefit is already open, or the customer has a paid one-time order for the product, even if a benefit still needs them to connect an account. A product without benefits is never owned                                                                                                                                                                                                                                                                   |
| `busy`       | another call is making the same checkout and was not done after 5 seconds                                                                                                                                                                                                                                                                                                                                                                                       |
| `discount`   | Polar refused the discount when creating the checkout. Let the buyer choose whether to continue without it. Polar checks a per-customer limit on its checkout page, so that limit does not give this answer                                                                                                                                                                                                                                                     |
| `email`      | Polar cannot have the customer with this address. `missing`: the app gives no email. `unverified`: the app says `emailVerified: false`; have them confirm it first. `refused`: Polar does not take the address, such as one of a domain without mail. `taken`: another customer of your organization has it, such as a guest or a buyer of another of your apps; once you have proved the address, [`claimPurchases`](#claimpurchases) gives them that customer |

For a one-time product with benefits, the checkout checks Polar’s orders with `orders:read` before offering a new or existing checkout. A partial refund still counts as a purchase. A purchase that was refunded in full is no longer `owned` for its payment; its benefits count for as long as Polar leaves them open.

`additional: true` leaves out the first four, so a second click can sell the same plan twice; `"elsewhere"` leaves out only that one. It does not make a second checkout beside an open one.

### Two checkouts for the same benefits

Polar cannot close a checkout that the buyer already opened. Someone who opens a monthly plan, buys lifetime access in another tab and then pays for the monthly plan can be charged twice.

On `polar.order.paid`, `duplicateOf` names an earlier paid order for another product that covers every benefit of this purchase. The earlier order must still have money on it. Polar’s payment timestamps decide even if the webhooks arrive in reverse order. Order IDs break an exact tie. A renewal, a product without benefits, one with an extra benefit and a checkout requested with `additional: true` give `null`.

Give the token `events:read` or `events:write` for this check, as well as `orders:read`. Without evidence, including for a guest, an older checkout without a recorded start, or a missing payment in the last 100 payment events since checkout, the field is `null`. That does not prove there was only one payment.

Your app decides whether to refund. A busy refund throws here so the listener runs again. Other refusals go to the log for review. This listener refunds a one-time purchase only if its full price before tax is still refundable. It needs `refunds:write`. Polar handles tax. For a subscription, review future payments separately because refunding an order does not cancel the plan.

```ts
// server/listeners/refund-duplicate.ts
import { polarRequest, refundOrder } from "@hamur/polar/server"
import { defineListener, isActionFailure } from "hamur/server"

export default defineListener({
  on: "polar.order.paid",
  async run({ order, duplicateOf, reason, amount, tax }, { log }) {
    if (!duplicateOf || reason !== "purchase") return
    const current = await polarRequest("GET", `/v1/orders/${encodeURIComponent(order)}`)
    if (!current || typeof current !== "object" || !("refundable_amount" in current)) return
    const refundable = current.refundable_amount
    if (typeof refundable !== "number" || refundable <= 0 || refundable !== amount - tax) return
    const result = await refundOrder(order, { reason: "duplicate", amount: refundable, id: `duplicate:${order}` })
    if (!isActionFailure(result)) return
    if (result.data.reason === "busy") throw new Error("Refund in progress")
    log.warn("Review this duplicate payment", { order, reason: result.data.reason })
  },
})
```

### The way back

Polar sends the buyer to `GET /_hamur/polar/return` below `app.baseURL`, on the origin of `site.url`, or under `hamur dev` on the one the browser asked. It answers a redirect to `to` when the checkout is paid and to `back` when it is not. A payment that is still under way after 4 seconds leads to `to` as well; the webhook says when it has arrived. After a payment it reads the customer from Polar, up to four times in 4 seconds, so access is there before the webhook is. The ID in the address opens nothing: one that is unknown or another customer's leads to `polar.redirect.account`. A checkout that Polar gave to another of its customers is an error in the log, with the ID of the checkout, and is not taken for a paid one.

Polar adds `customer_session_token` to this address, a login to the customer's portal. The module never logs it, and its answer sends the browser on without it. A proxy, a CDN or a tracer in front of the app must not keep the query of `/_hamur/polar/return`.

It answers before the steps of the app's own `server/index.ts`, so a file of `polar.customer` must find the customer from the request, not from what such a step put in `event.context`.

When Polar takes longer than that, [`getBilling`](#getbilling) names the product in `activating`, for a page that says the payment has arrived.

### `openPortal`

```ts
function openPortal(event: HamurEvent): Promise<HamurRedirect | ActionFailure<PortalFailure>>
```

Sends the customer of the event to a new session of Polar's portal, where they cancel, change the card and read their invoices. The portal leads back to `polar.redirect.account`. Each call opens a session of its own, and its address is in no log line and no cache.

The portal can offer products of other apps in the same Polar organization, even ones absent from `polar.products`. A payer gets the whole portal. A team member with `pays: false` or a person known only by a seat gets a member session for their own benefits when Polar confirms the member role. Otherwise the answer is `none`.

```ts
export const manage = defineHandler({ method: "POST", handler: (_, { event }) => openPortal(event) })
```

Without a customer it throws a 401. The access token needs the scope `customer_sessions:write`.

### `PortalFailure`

```ts
interface PortalFailure {
  reason: "none"
}
```

The data of a `fail(409)`: Polar does not know the customer, who has bought nothing yet.

### `changePlan`

```ts
function changePlan(
  event: HamurEvent,
  product: ProductName,
  options?: { from: ProductName },
): Promise<HamurRedirect | ActionFailure<PlanFailure>>
```

Moves one active or trial subscription to `product`. If the customer has several subscriptions, name the current product in `from`. Both products must have an `interval`. A subscription with a failed payment, a pause or a [trial](https://polar.sh/docs/features/trials) that ended without a card still counts when choosing which to change. If the choice is ambiguous, nothing changes.

Only a subscription to a product of `polar.products` counts and changes; one of another app of your organization stays as it is. To stop selling a plan, archive it in Polar and keep it in `polar.products` while customers have it. `getProducts` leaves it out, `hamur polar check` reports the archive without asking you to undo it, and `changePlan` can still move a customer from it to a plan on sale. Polar charges the difference as your organization's proration setting says; with the setting for the next period, the plan changes when that begins, and until then `getBilling` shows the present one. A call for the present plan takes such a change back. A customer without a card can get a plan with a price at once and unpaid when its interval is the same; with another interval Polar charges at once, and without a card that is `payment`. Then the customer is read from Polar and stored, and the answer is a redirect to `polar.redirect.account`. For the plan they have or change to already nothing is changed. A subscription that ends with its period stays as it is, and the answer is `cancelled`, for the present plan too.

```ts
export const goYearly = defineHandler({
  method: "POST",
  handler: (_, { event }) => changePlan(event, "pro-yearly", { from: "pro-monthly" }),
})
```

Without a customer it throws a 401. A plan may show in `getBilling` some seconds after the redirect, when Polar's webhook has come. The access token needs the scopes `subscriptions:read`, `subscriptions:write`, `customers:read` and `products:read`.

### `PlanFailure`

```ts
interface PlanFailure {
  reason: "quantity" | "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment"
}
```

The data of the failure when the plan stays as it is:

| `reason`    | Status | When                                                                                                                                                  |
| ----------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `none`      | 409    | no subscription matches. With `from`, the customer may already be on another plan                                                                     |
| `unpaid`    | 409    | the last payment failed, the subscription is paused or its trial ended without a card. Send them to [`openPortal`](#openportal)                       |
| `several`   | 409    | more than one subscription matches. Supply `from` to narrow the choice. Two subscriptions to that product still give `several`                        |
| `cancelled` | 409    | the subscription ends with its period; the customer resumes it in the portal of [`openPortal`](#openportal)                                           |
| `busy`      | 409    | Polar is changing the subscription at this moment, or a change of yours, such as of the seats, the discount or the catalog, waits for the next period |
| `payment`   | 402    | Polar could not collect payment. The card may be missing or declined. Send the customer to [`openPortal`](#openportal) to update it                   |

Other refusals throw as for [`polarRequest`](#polarrequest). A missing, archived or non-recurring target product gives a diagnostic. Expect a [`PolarRefusedError`](#polarrefusederror) for a product version no longer sold, a visibility restriction, a missing price in the subscription currency, or a custom price. A change between products with different `per` values returns `quantity` (409).

### `changeQuantity`

```ts
function changeQuantity(
  event: HamurEvent,
  product: ProductName,
  quantity: number,
): Promise<HamurRedirect | ActionFailure<QuantityFailure>>
type QuantityFailure =
  | { reason: "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment" }
  | { reason: "quantity"; least: number; most: number | null }
```

Use a POST handler for the payer. Set the total number of seats or units for one running plan. Polar applies the organization’s proration settings. Repeating the number sends no update. A new number replaces a scheduled quantity change. The current number cancels it. Another scheduled change gives `busy`.

The same failures apply as for `changePlan`. An out-of-range count gives `quantity` (422). For seats, `least` includes the seats already assigned. A missing upper bound is null. A fraction, zero, a negative number or a one-time product gives HAMUR_E7201. A plan for one gives HAMUR_E7237. In tests, the fake accepts 1 through 300. You can also use `fakePolar.pay(customer, product, { quantity: 5 })`.

### `getSeats`

```ts
function getSeats(event: HamurEvent): Promise<SeatGroup[]>

interface SeatGroup {
  id: string // subscription or one-time order
  product: ProductName
  total: number
  free: number
  seats: Seat[]
}

interface Seat {
  id: string // identifies this member in this place
  user: string | null // app ID, null until known
  email: string
  status: "claimed" | "pending"
}
```

Only the payer can list, assign or revoke seats. The list comes from Polar for each running subscription and paid order of a configured seat product. Revoked places count as free. A Polar outage gives a 503.

### `assignSeat`

```ts
function assignSeat(
  event: HamurEvent,
  product: ProductName,
  person: { id?: string; email: string },
  options?: { invite?: true },
): Promise<Seat | ActionFailure<SeatFailure>>

type SeatFailure = { reason: "none" | "unpaid" | "full" | "email" } | { reason: "wait"; seconds: number }
```

Use a POST handler. Look up the person's ID and address on the server. With an ID, the member can use the seat as soon as the grant arrives. Without an ID, send your own link and call `claimPurchases` after verification. With `invite: true`, Polar sends a link valid for 24 hours. Calling again resends a pending invitation. Omitting `invite` replaces a pending invitation with a claimed seat in two steps, removal then assignment. If the second is rate limited or interrupted, `polar:sync` resumes the replacement. HAMUR_W7238 means a place needs manual assignment. A claimed seat is returned unchanged. For one-time purchases the oldest order with room is used first.

A 409 means the payer has no such purchase (`none`), the plan is not running (`unpaid`), all places are taken (`full`) or the address cannot be used (`email`). For `full`, raise the quantity or buy more places. Polar limits assignments and resends, including refusals, to six a minute and twelve an hour. A 429 returns `wait` with `seconds` and a `Retry-After` header. The pause applies across customers. A buyer waiting for their first seat takes priority for five minutes after payment. Retry the request after the wait.

### `revokeSeat`

```ts
function revokeSeat(event: HamurEvent, seat: string): Promise<void>
```

In a POST handler pass the ID from `getSeats`. A malformed ID gives HAMUR_E7201. A seat missing from the payer's list or already given to someone else is ignored. Polar reuses place IDs and cannot condition the removal on the member. Avoid changing the same place in the portal during removal. Access ends when the updated state arrives. The bill stays the same until you change the quantity.

### `getSubscriptions`

```ts
function getSubscriptions(who: Who): Promise<Subscription[]>

interface Subscription {
  id: string
  product: ProductName
  status: "active" | "trialing" | "past_due" | "unpaid" | "paused" | "trial_ended"
  amount: number
  currency: string
  interval: PolarInterval
  intervalCount: number
  quantity: number | null
  renewsAt: string | null
  endsAt: string | null
  pausesAt: string | null
  resumesAt: string | null
  next: { product: ProductName | null; quantity: number | null; at: string } | null
}
```

Reads Polar for the plans of this customer in `polar.products`, including ended trials, paused plans and payments due. Use it for the billing page. [`getBilling`](#getbilling) reads the local copy of active plans. An event needs a signed-in customer (401 without one) who may pay for the team (403 otherwise). Reserve `{ customer }` for your own administration.

`amount` is in the smallest unit of `currency`. `quantity` counts seats or units where the plan has them. Times are ISO strings. `renewsAt` is null when the plan will end, pause or is already stopped. `next` describes a scheduled change, with a null product if none of your products is named.

### `cancelPlan`, `pausePlan`, `resumePlan`

```ts
function cancelPlan(
  event: HamurEvent,
  product: ProductName,
  options?: { reason?: CancelReason; comment?: string },
): Promise<HamurRedirect | ActionFailure<CancelFailure>>
function pausePlan(
  event: HamurEvent,
  product: ProductName,
  options?: { until?: Date | string },
): Promise<HamurRedirect | ActionFailure<PauseFailure>>
function resumePlan(
  event: HamurEvent,
  product: ProductName,
  options?: { charge?: true },
): Promise<HamurRedirect | ActionFailure<ResumeFailure>>

type CancelReason =
  | "customer_service"
  | "low_quality"
  | "missing_features"
  | "switched_service"
  | "too_complex"
  | "too_expensive"
  | "unused"
  | "other"
type CancelFailure = { reason: "none" | "several" | "busy" }
type PauseFailure = { reason: "none" | "several" | "busy" | "cancelled" | "trial" | "paused" | "until" }
type ResumeFailure = { reason: "none" | "several" | "busy" | "unpaid" | "paused" }
```

Use POST handlers with the same payer requirement as `getSubscriptions`. Your app decides which actions to allow. Polar's portal settings apply only in the portal. Each action checks the named plan at Polar, skips a change already in place, refreshes the copy on success and redirects to `redirect.account` (303). A failure returns 409. `none` means no matching plan, `several` means more than one of that product (use the portal), and `busy` means Polar locked the plan (try later).

- `cancelPlan` ends an active plan or trial at the period boundary, replacing any scheduled pause. It immediately ends a paused, past due or unpaid plan or an ended trial and voids an outstanding order.
- `pausePlan` stops access and charges after this period. At `until`, if given, Polar resumes the plan and bills for a new period. Use an ISO timestamp or a Date after both now and the period end (`until` on failure). A trial returns `trial`, a scheduled cancellation returns `cancelled`, and an inactive plan awaiting payment returns `none`. An existing pause or a different scheduled pause returns `paused`. Undo a scheduled pause before changing its date.
- `resumePlan` undoes a scheduled pause or cancellation without a charge. An ended trial or a payment due returns `unpaid` (open the portal). A pause already in effect returns `paused` unless you pass `charge: true` after confirming the price with the customer. That starts access and a new period immediately. Polar attempts payment about 15 minutes later, even if the customer has no card. If payment fails, the plan becomes `past_due` and access ends. To wait for payment, listen for `polar.order.paid` with reason `subscription_cycle`.

With the fake, `renew` applies a scheduled pause. Call it again at or after `until` to restart. After a restart use `renew` or `failPayment` to simulate the later charge.

### `getDownloads`

```ts
function getDownloads(who: Who): Promise<Download[]>
interface Download {
  id: string
  benefit: BenefitName
  name: string
  type: string
  size: number
  version: string | null
  checksum: string | null
  url: string
}
```

Lists the files of the buyer's grants, including a seat holder's own files. The response is private. Without a file grant the list is empty and needs no Polar call. When a copy from 0.7.0 lacks grant details the first listing refreshes it. Polar requires a member session (`customer_sessions:write`). The server discards the session token after reading the list. `type` is the MIME type, `size` is in bytes and `checksum` is SHA-256 in hexadecimal when available.

`url` points to `_hamur/polar/download/<id>` under the app's base URL. A GET without a session redirects to `redirect.account`. The app checks the signed-in customer's grants and reads the current list from Polar. A missing file or lost access gives 404. Each person can make 30 download requests per minute, then gets 429. Team members have separate limits in each team. If Polar is unavailable the answer is 503.

A successful 302 has `Cache-Control: private, no-store` and `Referrer-Policy: no-referrer`. Its Location header holds a bearer URL valid for one hour, even if the benefit is removed in the meantime. Only share the app's link. Use `requireAccess` on your own route for files you host yourself.

### `getLicenses`

`getLicenses(who: Who): Promise<License[]>` reads the license grants in the local copy, then asks Polar for each key. Without a grant it makes no call. A copy from 0.7.0 that holds grants is refreshed once to learn which have keys. A seat holder gets their own key. The response is private and must not be stored in a cache. Requires `license_keys:read`.

```ts
type Conditions = Record<string, string | number | boolean>
interface LicenseCheck {
  id: string
  customer: string | null
  expiresAt: string | null
  usage: number
  usageLimit: number | null
  activation: string | null
}
interface License extends Omit<LicenseCheck, "customer" | "activation"> {
  benefit: BenefitName
  key: string
  status: "granted" | "revoked" | "disabled"
  activations: Array<{ id: string; label: string; createdAt: string }>
  activationLimit: number | null
}
```

### `checkLicense`

`checkLicense(benefit, key, options?)` checks the key against the named benefit. The key proves possession, so no user session is required. Rate limit the handler. Checks, activations and releases use `license_keys:write` and read the organization once from a product with `products:read`. The answer is a `LicenseCheck` with the buyer's app ID when known, or an action failure.

- `activation` is the ID from activation. A key with limited places requires it even if places are still free. Without it the reason is `activation` (403).
- Send the same `conditions` used for activation. A wrong benefit, key, device or condition gives `invalid` (403).
- `use` counts that many units. A limit exceeded gives `usage` (409) and counts nothing. A successful check without `use` says nothing about units left. A timeout may already have counted.

Keys and new labels take 1 to 500 characters. A conditions or metadata record takes up to 50 entries, names of 1 to 40 characters and values that are booleans, finite numbers or strings of 1 to 500 characters. Send a nonnegative safe integer for `use`. Invalid inputs give `invalid` (400). A malformed activation ID gives `invalid` (403) on a check and does nothing on release.

### `activateLicense`

`activateLicense(benefit, key, { label, conditions?, meta? })` reserves a place and returns a `LicenseCheck` with its activation ID. The label names the device. Both optional records are `Conditions`. The key is checked against the benefit before reserving a place, across all versions of that benefit. A wrong benefit returns `invalid` (403). A key without a device limit returns `activation: null` and takes no place. A valid key without a free place gives `limit` (409). A 503 may mean the place was taken.

### `deactivateLicense`

`deactivateLicense(key, activation): Promise<void>` frees the place. Releasing it again does nothing.

### `getOrders`

```ts
function getOrders(
  who: Who,
  options?: { page?: number; perPage?: number },
): Promise<{
  items: Order[]
  page: number
  perPage: number
  total: number
  pages: number
}>
```

Reads the orders of this shop’s products from Polar with `orders:read`, newest first, excluding drafts. Pages start at 1 with 20 orders by default and at most 100. Pass the event on a billing page. Only the payer may see the orders. Reserve `{ customer: id }` for trusted server code.

An order has `id`, invoice `number` or null, `product`, `title`, `status`, billing `reason`, `createdAt`, `subscription` and `quantity` (both nullable), `currency` and amounts in the smallest currency unit. Both `amount` and `refunded` include tax. `tax` is the original tax. `refundable` excludes tax. `dispute` is the latest known `DisputeStatus` or null. A dispute other than `won` makes `refundable` zero, even when the order still shows as paid.

`invoice` is null for pending or void orders. Otherwise it points to `_hamur/polar/invoice/<order>` under the app base. Open that path with an ordinary link. Guests go to the account page. A team member who cannot pay gets 403, an unknown order or another customer’s order gets 404. After 30 requests in a minute the customer gets 429. If billing details are missing the customer goes to the portal. A document still being generated after four seconds gives 503 with `Retry-After: 5`. The app redirects to a private, temporary link once it is ready.

### `refundOrder`

**A refund alone leaves benefits and future charges in place.** Use `revoke: true` to end access too. This function has no customer argument. Authorize the admin in your POST handler before calling it, as in the [payments guide](/polar#refund-a-payment). Give the token `orders:read`, `products:read`, `refunds:read` and `refunds:write`, plus `subscriptions:write` to end a plan.

```ts
function refundOrder(order: string, options: RefundOptions): Promise<Refund | ActionFailure<RefundFailure>>

type RefundOptions = { reason: RefundReason; comment?: string; revoke?: boolean } & (
  { amount?: undefined; id?: string } | { amount: number; id: string }
)
type RefundReason =
  "duplicate" | "fraudulent" | "customer_request" | "service_disruption" | "satisfaction_guarantee" | "other"
interface Refund {
  id: string | null
  status: "pending" | "succeeded"
  amount: number
  tax: number
  currency: string
  revoked: boolean
}
type RefundFailure =
  { reason: "none" | "unpaid" | "refunded" | "disputed" | "busy" | "failed" } | { reason: "amount"; refundable: number }
```

Omit `amount` to refund all that remains. A partial refund needs a positive integer in the smallest currency unit, without tax. Polar adds the proportional tax. Supply a unique `id` for each intended partial refund (HAMUR_E7201 if missing). Use up to 500 characters without personal data. The ID goes to Polar as `metadata.hamur_refund`. A full refund defaults to the order ID. Never use the order ID for a partial refund. Changing the amount on a used ID gives `amount` instead of a receipt.

A second call with the same ID looks up the refund at Polar, including a pending one. If the first call is still in progress, `busy` means to retry with the same ID after five minutes. A definite answer releases the reservation immediately. A timeout gives a 503 and the payment may already have gone back. The module never repeats the POST itself. Keep the ID and amount unchanged on a retry. The check relies on Polar listing an accepted refund and on the servers’ clocks and any in-flight POST staying within the five-minute reservation. Polar does not provide an idempotency key. The webhook and sync deliver `polar.order.refunded` as for dashboard refunds.

For a one-time order, request revocation with the refund. Asking for revocation later gives HAMUR_W7236. End access in Polar. For a subscription the module asks Polar separately to end it immediately. With `revoke: true`, a receipt with `revoked: false` and HAMUR_W7235 means the subscription may still renew. Check the logged cause, correct any missing scope and retry the same call to end it. **Revoking an older subscription order ends the current plan. It does not refund any newer orders.** If only cancellation was needed because the order was already fully refunded elsewhere, the receipt has `id: null` and zero amounts.

`none` (404) means no order or a product outside the config. `amount` (422) includes the remaining refundable amount before tax. The other failures are 409. `unpaid` means the order was never paid, `refunded` means nothing remains, `disputed` means an open or lost dispute prevents a refund, and `failed` means Polar reports a failed or canceled refund. For an explicit ID, use a new ID after this refusal. With no ID, a full refund can be tried again.

### `trackUsage`

```ts
function trackUsage(who: Who, meter: MeterName, options?: TrackOptions): Promise<void>
```

Counts usage of the customer on one of `polar.meters`, which Polar bills. It resolves when a row in the database has it and never waits for Polar, so a Polar that is down loses nothing and slows nothing.

```ts
export const transcribe = defineHandler({
  method: "POST",
  async handler(_, { event }) {
    const job = await startJob(event)
    await trackUsage(event, "minutes", { id: job.id, amount: job.minutes })
    return { job: job.id }
  },
})
```

The rows go to Polar after the answer, up to 100 in one request and at most one request a second from one process, and [`polar:sync`](#polarsync) sends what is left. A row is deleted once Polar has it. A call without a customer, or for one you [deleted](#deletecustomer), throws a 401, so usage is never dropped in silence. The access token needs the scope `events:write`.

In Polar the meter filters on the event name, which is the name in `polar.meters`, and counts the events or sums their property `amount`.

Polar refuses a value it does not take, such as a name that is too long. The row then stays in `polar_usage` with its `error`, the others are sent, and the log says once: `Polar refused usage 5b0c7d1e… of "minutes": name: String should have at most 128 characters; it is kept in polar_usage and not sent again`. That is the `id` of the row; the one you gave is in its `call_id` and never in the log.

It is not a limit: [`getBilling`](#getbilling) shows `used` as of the last state from Polar, some time behind, and Polar bills what goes past the included units. An app that must stop at a number counts in a table of its own.

### `TrackOptions`

```ts
interface TrackOptions {
  id?: string // your name of what is counted; the same one again counts once
  amount?: number // more than 0 and at most 2^53 - 1, default 1
  at?: Date // when it was used, default now
}
```

Give an `id` wherever a call may be repeated, such as in a task that runs again after it failed: for one customer and one meter an `id` counts once, with the values of the first call. Without it each call counts.

### `claimPurchases`

```ts
function claimPurchases(event: HamurEvent, options: ClaimOptions): Promise<ClaimResult>
```

Gives the customer of the event what [a guest](#a-guest) bought with an email address, with access at once.

**Whoever claims an address gets its purchases.** Call it only where the app has just proved that the address is the visitor's: after they opened a link you sent there, or with an address that an OAuth provider says is verified. Never pass one that was typed into a form.

```ts
import { claimPurchases } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const claim = defineHandler({
  method: "POST",
  async handler(_, { event }) {
    const { user } = await requireUserSession(event)
    if (!user.emailVerified) return { result: "unverified" }
    return { result: await claimPurchases(event, { verifiedEmail: user.email }) }
  },
})
```

On a shop selling seats, the verified address also claims unbound seats for the signed-in member. A member who does not pay can claim seats only. The result is `"claimed"` if either seats or purchases were found. If Polar limits assignments, `polar:sync` finishes pending invitations later. Never take the address from an unverified form field.

Without a customer it throws a 401. The access token needs the scopes `customers:read` and `customers:write`.

### `ClaimOptions`, `ClaimResult`

```ts
interface ClaimOptions {
  verifiedEmail: string
  adopt?: (externalId: string) => boolean | Promise<boolean> // for the customer of another app of your organization
}
type ClaimResult = "claimed" | "none" | "taken"
```

| Result    | When                                                                                                                                                                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claimed` | the purchases are the customer's, also when they were before                                                                                                                                                                                                   |
| `none`    | nobody bought with the address                                                                                                                                                                                                                                 |
| `taken`   | they belong to another account of the app, or to a customer of another of your apps whom `adopt` does not take, or this account is a customer of Polar already, under another address. Nothing is changed: Polar never moves an account and does not merge two |

#### A customer of another app

Polar has one customer for an address in an organization. Someone who bought in another of your apps is that customer, and `startCheckout` answers `taken` here. A customer without an external ID is claimed as a guest is. One with an external ID keeps it, so say with `adopt` that this app may use it:

Here `hasAccount` looks up an ID in this app's user database.

@include samples/polar/server/claim-shared.ts

`adopt` gets the external ID and answers `true` only when it is no account of this app; otherwise two of your users would share what they paid for. From then on the visitor has that customer: every function of this module and every event still takes and gives your own ID, and a row of `polar_links` holds the pair. It is `taken` whatever `adopt` says when another user has the customer already, or when this app sold to that ID.

When the link starts, the app gets one `polar.access.granted` event for each configured benefit the customer already has. Repeating the claim creates no further grants. The usual listener retries apply.

A checkout does not change the address or the name of such a customer. In the portal they see what they bought in each app. When the other app deletes the customer, their purchases of this app end too, and they buy again under your ID.

### `deleteCustomer`

Use the same distinct IDs as in `polar.customer`. For example, `deleteCustomer("42")` deletes the user and `deleteCustomer("team:42")` deletes the team. If both have the same ID, deleting the user ends the team’s subscription too.

```ts
function deleteCustomer(id: string | number): Promise<void>
```

Call it when you delete an account, with the ID the customer has in the app. What they had is closed before it resolves. After the answer Polar deletes the customer and their personal data and cancels their subscriptions, so nobody pays for an account that is gone; `polar:sync` asks again until Polar has done it. A customer who was [taken over from another app](#a-customer-of-another-app) stays there: only their subscriptions to products of `polar.products` are cancelled. Where your apps give a person the same ID, they have one customer, and this ends their subscriptions in all of them. Usage that is not sent yet is sent first, since Polar counts it for nobody afterwards; it holds the deletion for two hours at most.

```ts
export const deleteAccount = defineHandler({
  method: "POST",
  async handler(_, { event }) {
    const { user } = await requireUserSession(event)
    await deleteCustomer(user.id)
    await deleteUser(user.id)
    await clearUserSession(event)
  },
})
```

It refunds nothing. A checkout that was open and is paid after the deletion opens nothing: the customer is deleted at Polar again and a subscription or a trial is cancelled. [`polar:sync`](#polarsync) looks at each such checkout until it is paid or has expired, so a trial ends before its first charge though its webhooks are lost. For a payment `polar.order.paid` comes with `customer: null`, and the log names the order to refund: `order 7c0a1f0e… was paid for a deleted account: it opens nothing, a subscription it began is cancelled, and the payment is not refunded`.

When `polar:sync` recovers a paid order without its payment webhook, the order creation time cannot tell whether payment came before deletion. The log flags the unknown payment time. Check the payment in Polar before refunding.

For a linked account, `polar:sync` checks for subscriptions until the last open checkout has expired or been paid. It then clears the checkout rows and keeps the ended link so a late payment or refund has `customer: null`. A new claim can replace that link. Orders created before the new claim still have `customer: null`.

A deleted ID stays deleted for 100 days, so never give one to another account. The module revokes trials that ended without a card before deleting the customer. Give the token `customers:write`, `subscriptions:read` and `subscriptions:write`, and `checkouts:read` to follow an open checkout.

Deleting a member ends their access at once. The deletion task removes the member at Polar. For the only owner, it revokes seats individually and warns with HAMUR_W7233 to appoint another owner.

### `polarRequest`

```ts
// A plain string gives the untyped form. Templates select the options and result below.
type Value = string | number | boolean
function polarRequest(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options?: {
    body?: unknown // sent as JSON
    params?: Record<string, string>
    query?: Record<string, Value | readonly Value[] | Record<string, Value | readonly Value[]> | null | undefined>
  },
): Promise<unknown>
```

The parsed answer of [Polar's API](https://polar.sh/docs/api-reference), `undefined` for an answer without a body. `path` starts with `/`, such as `/v1/orders/`; pass an ID from outside in `params` so it is encoded once. The call goes to the server that `polar.server` names, with the token of `polar.accessToken` and the header `Polar-Version: 2027-01`, and follows no redirect.

```ts
const orders = await polarRequest("GET", "/v1/orders/", { query: { external_customer_id: "u1", limit: 10 } })
await polarRequest("PATCH", "/v1/discounts/{id}", {
  params: { id: discountId },
  body: { ends_at: new Date().toISOString() },
})
```

For an organization operation in Polar's 2027-01 contract, a literal template selects the method, path parameters, query, body and return type. Supply `params` for every placeholder. Values are encoded as single segments. Empty strings, `.` and `..` give HAMUR_E7201. Pass metadata filters as an object, for example `query: { metadata: { shop: "books" } }`. Order export returns CSV text.

TypeScript checks the contract at compile time. The answer is not validated at runtime. A plain string or an unlisted path still returns `Promise<unknown>`. When upgrading, check any casts that assumed a different answer. Only call this function after authorizing the person for that operation.

Each request has 10 seconds. A `GET` is sent up to three times after a 429, a 5xx or a lost connection, any other method only after a 429, except that a POST to `/v1/refunds/` is never repeated. `Retry-After` is waited for up to 5 seconds; a longer one ends the call.

| What happened                                                   | What is thrown                                                                                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the variable is not set                                         | `polar.accessToken reads POLAR_ACCESS_TOKEN, which is not set`; a built server also logs it when it starts                                                                           |
| 401                                                             | `Polar refused the access token (401); polar.server is "sandbox", and a token works only where it was made`                                                                          |
| 403 for a scope                                                 | `Polar refused POST /v1/checkouts/ (403): the access token has no scope checkouts:write`                                                                                             |
| 404 without the version asked in its `polar-version` header     | `Polar no longer answers API version 2027-01; update @hamur/polar`                                                                                                                   |
| 422, the product does not exist                                 | `Polar's sandbox has no product "pro-monthly" on sale; give one that external ID: polar products update <id> --data '{"external_id":"pro-monthly"}'`                                 |
| 422, the product is archived                                    | `Polar's sandbox has archived product "pro-monthly" and sells it no more; bring it back in Polar: polar products update <id> --data '{"is_archived":false}'`                         |
| 422, the product is sold once and the call needs a subscription | `Polar's sandbox sells product "pro-monthly" once and not as a subscription; make a recurring product with that external ID in Polar, or take its interval out of polar.products`    |
| no answer, a 3xx, a 429 or a 5xx                                | a 503 whose `cause` says `Polar answered 503 to POST /v1/checkouts/` or `Polar did not answer POST /v1/checkouts/ in 10 s`; the visitor gets `Service Unavailable` and `Retry-After` |
| any other 4xx                                                   | a [`PolarRefusedError`](#polarrefusederror)                                                                                                                                          |

The log has the status and Polar's error type, and never a body, the token, a query or an ID of the path. With `"fake"` no request leaves the process: [the fake](#the-fake) answers.

### `PolarRefusedError`

```ts
class PolarRefusedError extends Error {
  readonly status: number // a 4xx, such as 402, 404, 409 or 422
  readonly type: string | undefined // Polar's name of the error, such as "ResourceNotFound"
  readonly detail: unknown // Polar's text, or the list of wrong values of a 422
}
```

What `polarRequest` throws when Polar understood the call and said no, so an app can tell an order that does not exist from a Polar that is down:

```ts
import { PolarRefusedError, polarRequest } from "@hamur/polar/server"

async function readOrder(id: string) {
  try {
    return await polarRequest("GET", `/v1/orders/${encodeURIComponent(id)}`)
  } catch (error) {
    if (error instanceof PolarRefusedError && error.status === 404) return null
    throw error
  }
}
```

Its message is `Polar refused GET /v1/orders/<id> (404 ResourceNotFound)`. `detail` may repeat what the call sent, so do not log it or show it to a visitor. Uncaught, it is a 500 `Internal Server Error` for the visitor.

## `@hamur/polar/middleware`

### `requireAccess`

```ts
function requireAccess(benefit: BenefitName): FunctionMiddleware
```

A middleware that lets a customer with `benefit` through, for a request list and for a handler:

```ts
// server/index.ts: pages by path, before any render
export default defineServer({
  middleware: [{ route: "/reports/**", handler: requireAccess("pro") }],
})

// server/reports.ts: the data, on every call
export const listReports = defineHandler({
  method: "GET",
  middleware: [requireAccess("pro")],
  handler: () => readReports(),
})
```

- In a request list, a `GET` or `HEAD` that prefers HTML answers 302 to `polar.redirect.pricing`, under `app.baseURL`, with or without a customer.
- Any other request, and every call of a handler, answers 401 `Unauthorized` without a customer, and 403 `This needs "pro"` with `data: { benefit: "pro" }` with one.
- A name that no product lists is a type error; one that gets past the types is a 500 at the first request, and the log has `requireAccess: "por" is not in the benefits of polar.products (pro, handbook)`.

## `@hamur/polar/test`

### `fakePolar`, `FakePolar`

```ts
const fakePolar: FakePolar
interface FakePolar {
  benefit(
    name: BenefitName,
    options:
      { license: { activations?: number; usage?: number } } | { files: readonly { name: string; text: string }[] },
  ): Promise<void>
  pay(customer: string, product: ProductName, options?: { tax?: number; grant?: false }): Promise<void>
  endTrial(customer: string, product: ProductName): Promise<void>
  renew(customer: string): Promise<void>
  failPayment(customer: string): Promise<void>
  cancel(customer: string, options?: { now?: boolean }): Promise<void>
  dispute(customer: string, product: ProductName, status: DisputeStatus): Promise<void>
  answer(method: string, path: string, body: unknown): Promise<void> // method, template and response must match the contract
  refund(customer: string, product: ProductName, options?: { amount?: number; revoke?: boolean }): Promise<void>
  deliver(): Promise<void>
  holdWebhooks(): Promise<void>
  releaseWebhooks(options?: { twice?: boolean; reversed?: boolean; drop?: boolean }): Promise<void>
  usage(customer: string, meter: MeterName): Promise<number>
  fail(status: number | null): Promise<void>
  lag(options: { payment?: number; state?: number }): Promise<void>
  reset(): Promise<void>
}
```

Plays the buyer, the bank and the time of [the fake](#the-fake) in the app under test. `setup` and the test preload build the app with the fake whatever `polar.server` says, so a test never reaches Polar. A customer is named by the ID the app knows them by.

```ts
import { fakePolar } from "@hamur/polar/test"
import { fetch, setup } from "hamur/test"
import { beforeEach, expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/.." })
beforeEach(() => fakePolar.reset())

test("the report opens for a customer who paid, until the payment fails", async () => {
  const read = async () => (await fetch("/api/report", { headers: { "x-user": "u1" } })).status
  expect(await read()).toBe(403)
  await fakePolar.pay("u1", "pro-monthly")
  expect(await read()).toBe(200)
  await fakePolar.failPayment("u1")
  expect(await read()).toBe(403)
})
```

Each method resolves once the app has answered the webhooks of what it did, so the next line of the test sees the new access.

| Method            | What it does                                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pay`             | buys the product, for a customer Polar need not know yet, whose address is then `<id>@buyer.test`; `tax` is the cents on top of the price. Use `grant: false` for a paid one-time order whose benefits are still waiting                        |
| `endTrial`        | creates a subscription whose trial ended without a card. It grants no access. Use `renew` or add a card in the fake portal to pay for the first period                                                                                          |
| `renew`           | ends the period of the customer's subscriptions: the next one is paid, a cancelled one is over, and a payment that had failed is paid                                                                                                           |
| `failPayment`     | ends the period with a card that is refused; the benefits are gone until `renew`                                                                                                                                                                |
| `cancel`          | cancels at the end of the period, which keeps the benefits until `renew`, or with `now` at once                                                                                                                                                 |
| `refund`          | gives back the last payment for the product, all of it or `amount` cents without the tax. The benefits stay, as they do in Polar; `revoke` takes those of a one-time product away and is an error for a subscription                            |
| `deliver`         | sends the webhooks that the app answered with an error again                                                                                                                                                                                    |
| `holdWebhooks`    | keeps webhooks back                                                                                                                                                                                                                             |
| `releaseWebhooks` | sends those that were kept back, each `twice`, in `reversed` order, or with `drop` none of them                                                                                                                                                 |
| `usage`           | the units of the meter that the fake has counted for the customer                                                                                                                                                                               |
| `fail`            | makes every call of the app to Polar fail with this status, 400 to 599, until `fail(null)` or `reset`; the methods of `fakePolar` still work                                                                                                    |
| `lag`             | makes the fake as slow as Polar: a payment on the page is `confirmed` for `payment` answers before it is `succeeded`, and `state` answers after a changed subscription still have the old state; one left out is 0, as both are without a call  |
| `reset`           | deletes every customer of the fake, which empties their rows in the app's database too, and ends `holdWebhooks`, `fail` and `lag`. An ID the app passed to [`deleteCustomer`](#deletecustomer) stays deleted, so give the next test another one |

Use `benefit` before buying to attach text files or issue license keys. Omit a limit for unlimited use. `reset` clears the setting.

For a call the fake leaves to your app, use `await fakePolar.answer("GET", "/v1/discounts/", { items: [], pagination: { total_count: 0, max_page: 1 } })`. The method and template select the response type. The answer applies until `reset()` and does not replace built-in operations.

A wrong argument is an error of the test: `fakePolar.pay: product must be one of polar.products ("pro-monthly") (got "pro")`. Without `setup` and without the preload every method throws `@hamur/polar/test: no app to drive; call setup() from hamur/test in this file or run the tests with the hamur/test/preload`.

## `@hamur/polar/cli`

Internal: an app never imports it, and any release may change it.

### `runPolarCommand`, `PolarCommand`

```ts
function runPolarCommand(args: PolarCommand, hamur: HamurContext, deps?: PolarDeps): Promise<number>
interface PolarCommand {
  command: "check" | "sync"
  all?: boolean
  out(line: string): void
}
```

The body of [`hamur polar`](/cli#hamur-polar): the core CLI makes the context (the dev config, or the production one with `--prod`) and calls it, so the core holds no `@hamur/polar` code. It resolves to the exit code. `deps` is what a test of the module puts in the place of the network.

## `@hamur/polar/devtools`

Internal: an app never imports it, and any release may change it. It is the browser code of [the devtools tab](#the-devtools-tab).

## `@hamur/polar/diagnostics`

Internal: an app never imports it, and any release may change it. It is the table of the module's errors and warnings, `HAMUR_E7201` to `HAMUR_W7233`.
