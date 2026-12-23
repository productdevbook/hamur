# `@hamur/polar`

The first-party module for payments with [Polar](https://polar.sh). It is not on npm yet: this version has the options, the types, the database tables, a client of Polar's API and the webhook that keeps a copy of what each customer has, and sells nothing. Add it to `use` with `db()` and `auth()`, and pass its options to its call, `polar({ … })`.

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

The module, as `defineModule({ meta: { name: "polar" } })`. Its setup checks the options (a wrong value is an error naming the key, such as `polar.server must be "production", "sandbox" or "fake" (got "test")`), adds its five tables to the `default` connection of `@hamur/db` under the namespace `polar`, and refuses `@hamur/polar/server` in client code.

It needs `db()` in `use`: `@hamur/polar needs db() in use: what a customer may open is kept in your database`. It also needs `auth()` or `polar.customer`: `@hamur/polar does not know who is buying: add auth() to use, or name a file in polar.customer`. `accessToken` and `webhookSecret` must be `env("NAME")`: `polar.accessToken must be env("NAME"); a secret in the config file ends up in the repository`.

Without `server`, a build talks to `"production"`, and `hamur dev` uses `"fake"`, which needs no variable and no account. A build made with `HAMUR_TEST_BUILD=1` always uses the fake. `hamur dev` refuses `"production"`, and a build refuses `"fake"`, the `static` preset and an app without `site.url` (or `HAMUR_SITE_URL`). A production build with `"sandbox"` warns: `polar.server is "sandbox" in a production build: no payment is real`. A path of `polar.redirect` that no page has warns too.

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
  interval?: PolarInterval // set for a subscription
}
type PolarInterval = "day" | "week" | "month" | "year"
type PolarServer = "production" | "sandbox" | "fake"
```

### `ProductName`, `BenefitName`, `MeterName`

The names of the app's products, of their benefits and of its meters, as unions of strings, so a misspelt name is a type error. An app without meters has no meter name.

### `HamurPolar`

The interface behind the three names. Typegen fills it in from the options, in `.hamur/types/polar.d.ts`; an app never writes to it.

### The webhook

The module answers `POST /_hamur/polar/webhook` below `app.baseURL`, before the steps of the app's own `server/index.ts`, so a `requireUser` on `/**` does not turn Polar away. Make an endpoint for that address in Polar with the format `raw`, the API version `2027-01` and the events `customer.state_changed` and `customer.deleted`, and put its secret in the variable of `polar.webhookSecret`. To change a secret without losing a webhook, put the new one beside the old one with a comma between them, up to eight.

A webhook is Polar's when one of the secrets signed its ID, its time and its bytes ([Standard Webhooks](https://www.standardwebhooks.com)), and its time is at most 5 minutes from the server's.

| Answer | When                                                                                                                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 202    | what it says is stored, or there was nothing to store: an older state than the copy, a guest without an external ID, an event the module does not use                              |
| 403    | no secret signed it, or it is too old. The log says `refused a webhook: it is 412 s old` or `refused a webhook: no secret of polar.webhookSecret signed it`, at most once a minute |
| 413    | the body is over 1 MB                                                                                                                                                              |
| 500    | the database failed or the payload could not be read; Polar sends it again                                                                                                         |
| 503    | the variable of `polar.webhookSecret` is not set                                                                                                                                   |

The copy is one row of `polar_customers` for each customer: the external IDs of the granted benefits, the subscriptions and the meters, with the time Polar gave them, and never a name, an email or an address. A state is stored only when it is later than the one there, so webhooks that come twice, late, in another order or at once end in the same row.
An endpoint with another API version sends other fields. The module then reads the customer from Polar, stores that and warns: `the webhook endpoint sends API version 2026-10 and @hamur/polar reads 2027-01; the customer was read from Polar instead. Run hamur polar check`.

The log names a webhook's type, its ID and what was done, and never its body.

## `@hamur/polar/server`

### `polarRequest`

```ts
function polarRequest(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options?: {
    body?: unknown // sent as JSON
    query?: Record<string, string | number | boolean | readonly (string | number | boolean)[] | undefined>
  },
): Promise<unknown>
```

The parsed answer of [Polar's API](https://polar.sh/docs/api-reference), `undefined` for an answer without a body. `path` starts with `/`, such as `/v1/orders/`; an ID from outside goes through `encodeURIComponent` first. The call goes to the server that `polar.server` names, with the token of `polar.accessToken` and the header `Polar-Version: 2027-01`, and follows no redirect.

```ts
const orders = await polarRequest("GET", "/v1/orders/", { query: { external_customer_id: "u1", limit: 10 } })
```

Each request has 10 seconds. A `GET` is sent up to three times after a 429, a 5xx or a lost connection, any other method only after a 429. `Retry-After` is waited for up to 5 seconds; a longer one ends the call.

| What happened                                                   | What is thrown                                                                                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the variable is not set                                         | `polar.accessToken reads POLAR_ACCESS_TOKEN, which is not set`; a built server also logs it when it starts                                                                           |
| 401                                                             | `Polar refused the access token (401); polar.server is "sandbox", and a token works only where it was made`                                                                          |
| 403 for a scope                                                 | `Polar refused POST /v1/checkouts/ (403): the access token has no scope checkouts:write`                                                                                             |
| 404 that is not Polar's `ResourceNotFound` in the version asked | `Polar no longer answers API version 2027-01; update @hamur/polar`                                                                                                                   |
| 422 for a product of the body                                   | `Polar's sandbox has no product "pro-monthly" on sale; give one that external ID: polar products update <id> --data '{"external_id":"pro-monthly"}'`                                 |
| no answer, a 3xx, a 429 or a 5xx                                | a 503 whose `cause` says `Polar answered 503 to POST /v1/checkouts/` or `Polar did not answer POST /v1/checkouts/ in 10 s`; the visitor gets `Service Unavailable` and `Retry-After` |
| any other 4xx                                                   | a [`PolarRefusedError`](#polarrefusederror)                                                                                                                                          |

The log has the status and Polar's error type, and never a body, the token, a query or an ID of the path. With `"fake"` no request is sent yet and the call is a 503.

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

Nothing is exported yet.

## `@hamur/polar/test`

Nothing is exported yet.

## `@hamur/polar/cli`

Nothing is exported yet.

## `@hamur/polar/devtools`

Internal: an app never imports it, and any release may change it. Nothing is exported yet.

## `@hamur/polar/diagnostics`

Internal: an app never imports it, and any release may change it. It is the table of the module's errors and warnings, `HAMUR_E7201` to `HAMUR_W7224`.
