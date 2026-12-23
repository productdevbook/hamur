# `@hamur/polar`

The first-party module for payments with [Polar](https://polar.sh). It is not on npm yet: this version has the options, the types and the database tables, and sells nothing. Add it to `use` with `db()` and `auth()`, and pass its options to its call, `polar({ … })`.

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

## `@hamur/polar/server`

Nothing is exported yet.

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
