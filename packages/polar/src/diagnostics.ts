import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E7201: {
    title: "A polar option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause:
      "A `polar` option, or an argument of one of its functions, has a value the module does not accept. The message names it.",
    fix: "Fix the value as the message says.",
  },
  HAMUR_E7202: {
    title: "A Polar secret is written into the config",
    message: 'polar.{key} must be env("NAME"); a secret in the config file ends up in the repository',
    cause: "`polar.accessToken` or `polar.webhookSecret` holds something other than an `env()` reference.",
    fix: 'Declare the variable in `app/env.ts` and write `env("POLAR_ACCESS_TOKEN")` in the config. Make a new secret in Polar when the old one was committed.',
  },
  HAMUR_E7203: {
    title: "@hamur/polar is used without a database",
    message: "@hamur/polar needs db() in use: what a customer may open is kept in your database",
    cause: "`polar()` is in `use` and `db()` is not. The module checks access in its own tables, not at Polar.",
    fix: "Add `db()` of `@hamur/db` to `use`.",
  },
  HAMUR_E7204: {
    title: "@hamur/polar has no source for the customer",
    message: "@hamur/polar does not know who is buying: add auth() to use, or name a file in polar.customer",
    cause:
      "The buyer is the signed-in user of `@hamur/auth`, which is not in `use`, and `polar.customer` names no file.",
    fix: "Add `auth()` to `use`, or set `polar.customer` to a file whose default export returns the customer of a request.",
  },
  HAMUR_E7205: {
    title: "The file of polar.customer cannot be used",
    message: "polar.customer {file} {problem}",
    cause:
      "`polar.customer` names a file that is not there, or one without a default export. The path starts at the app's root.",
    fix: "Correct the path, and default-export a function that takes the event and returns `{ id, email, name }` or `null`.",
  },
  HAMUR_E7206: {
    title: "@hamur/polar is used on the static preset",
    message: "@hamur/polar needs a server for Polar's webhooks, which the static preset does not have",
    cause: "The `static` preset writes files only, and Polar tells the app of a payment with a request to its server.",
    fix: "Build for a preset with a server, such as `bun` or `cloudflare`.",
  },
  HAMUR_E7207: {
    title: "@hamur/polar is used without site.url",
    message: "@hamur/polar needs site.url: Polar sends the buyer back to it",
    cause:
      "Polar gets the full address the buyer returns to, and it is never taken from a request's `Host` header. `site.url` is not set.",
    fix: "Set `site.url` in `hamur.config.ts`, or `HAMUR_SITE_URL` in the build's environment.",
  },
  HAMUR_E7208: {
    title: "A build uses the fake Polar",
    message: 'polar.server "fake" gives access to whoever presses Pay; a build takes "production" or "sandbox"',
    cause: '`polar.server` is `"fake"` in a build, where a button would open what is for sale.',
    fix: 'Leave `polar.server` out, which is the fake in `hamur dev` and `"production"` in a build, or set `"sandbox"`.',
  },
  HAMUR_E7209: {
    title: "hamur dev uses the real Polar",
    message:
      'polar.server "production" under hamur dev would charge real cards; leave the key out for the fake, or use "sandbox"',
    cause: '`polar.server` is `"production"` while `hamur dev` runs.',
    fix: 'Leave `polar.server` out: it is the fake in `hamur dev` and `"production"` in a build. Use `"sandbox"` to try Polar itself with test cards.',
  },
  HAMUR_W7210: {
    title: "A build uses Polar's sandbox",
    message: 'polar.server is "sandbox" in a production build: no payment is real',
    cause: '`polar.server` is `"sandbox"` in a build, so buyers pay with test cards and no money moves.',
    fix: 'Leave `polar.server` out, or set `"production"`, in the build that takes payments.',
  },
  HAMUR_E7211: {
    title: "A Polar variable is not set",
    message: "polar.{key} reads {name}, which is not set",
    cause:
      "The server started without the environment variable that `polar.accessToken` or `polar.webhookSecret` names.",
    fix: "Set the variable where the server runs.",
  },
  HAMUR_E7212: {
    title: "A name that is not in the polar options",
    message: "{call}: {name} is not in {list} ({known})",
    cause: "A function got a product, a benefit or a meter that the options of `polar()` do not list.",
    fix: "Use a listed name, or add this one to `polar.products` or `polar.meters`.",
  },
  HAMUR_E7213: {
    title: "A Polar address is not a path of the app",
    message: '{subject} must be a path of the app, such as "/account" (got {shown})',
    cause: "An address that the visitor is sent to has a scheme or a host, or does not start with one `/`.",
    fix: "Write a path of the app, such as `/account`. `site.url` gives the origin.",
  },
  HAMUR_E7214: {
    title: "Polar refuses the access token",
    message: "Polar refused the access token (401); polar.server is {server}, and a token works only where it was made",
    cause:
      "The token is wrong, expired or revoked, or it was made in the other of Polar's two servers, production and sandbox.",
    fix: "Make an organization access token at the server that `polar.server` names, and put it in the variable of `polar.accessToken`.",
  },
  HAMUR_E7215: {
    title: "The Polar access token lacks a scope",
    message: "Polar refused {request} (403): the access token has no scope {scope}",
    cause: "The access token is valid and does not have the scope this call needs.",
    fix: "Add the scope to the token in Polar's settings.",
  },
  HAMUR_E7216: {
    title: "Polar has removed the API version",
    message: "Polar no longer answers API version {version}; update @hamur/polar",
    cause:
      "The module asks for one version of Polar's API, and Polar removes a version some months after a newer one came.",
    fix: "Update `@hamur/polar` to a release that reads a newer version.",
  },
  HAMUR_E7217: {
    title: "Polar does not have a product on sale",
    message:
      "Polar's {server} has no product {product} on sale; give one that external ID: polar products update <id> --data '{{\"external_id\":{product}}}'",
    cause: "A key of `polar.products` is the external ID of no live product at the server that `polar.server` names.",
    fix: "Give the product that external ID, or correct the key in `polar.products`.",
  },
  HAMUR_E7218: {
    title: "Polar did not answer",
    message: "Polar {problem}",
    cause: "Polar answered with an error, or no answer came in 10 seconds. The visitor gets a 503 and may try again.",
    fix: "Try again. When it stays, read Polar's status page, `https://status.polar.sh`.",
  },
  HAMUR_W7219: {
    title: "A Polar webhook is refused",
    message: "refused a webhook: {reason}",
    cause:
      "A request to the webhook address has no signature of a secret in `polar.webhookSecret`, or it is more than 5 minutes old.",
    fix: "Copy the secret of the endpoint from Polar into the variable of `polar.webhookSecret`. When the age is wrong, correct the server's clock.",
  },
  HAMUR_W7220: {
    title: "The Polar webhook endpoint has another API version",
    message:
      "the webhook endpoint sends API version {sent} and @hamur/polar reads {read}; {what} was read from Polar instead. Run hamur polar check",
    cause: "The endpoint in Polar was made with another API version than the one the module reads.",
    fix: "Run `hamur polar check`, which prints the command that corrects the endpoint.",
  },
  HAMUR_W7221: {
    title: "A paid Polar order opened nothing",
    message:
      "order {order} of {product} is paid and Polar has granted none of its benefits ({benefits}). Check the product benefits, seat assignment and connected accounts in Polar",
    cause: "The product may lack the benefits, or the buyer may still need to claim a seat or connect an account.",
    fix: "Compare the product benefits with `polar.products`. If they match, check the seat and any required account connection.",
  },
  HAMUR_W7222: {
    title: "A deleted account has paid",
    message:
      "order {order} was paid for a deleted account: it opens nothing, a subscription it began is cancelled, and the payment is not refunded",
    cause: "A checkout that was open when the account was deleted was paid afterwards.",
    fix: "Refund the order in Polar.",
  },
  HAMUR_W7223: {
    title: "Polar refuses a usage row",
    message: "Polar refused usage {id} of {meter}: {detail}; it is kept in polar_usage and not sent again",
    cause: "Polar did not accept the event that `trackUsage` wrote.",
    fix: "Correct what the message names, and count the usage again under another `id`.",
  },
  HAMUR_W7224: {
    title: "A polar.redirect path has no page",
    message: "polar.redirect.{key} {target} is no page of the app",
    cause:
      "The module sends visitors to `polar.redirect.pricing` and `polar.redirect.account`, `/pricing` and `/account` by default, and the app has no page there.",
    fix: "Add the page, or set the key to the path of the page that does its work.",
  },
  HAMUR_E7225: {
    title: "fakePolar has no app",
    message:
      "@hamur/polar/test: no app to drive; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
    cause: "`fakePolar` acts on the app under test, and the test file has none.",
    fix: "Call `setup()` from `hamur/test` at the top level of the file, or add `hamur/test/preload` to `preload` under `[test]` in `bunfig.toml`.",
  },
  HAMUR_E7226: {
    title: "A Polar product is archived",
    message:
      "Polar's {server} has archived product {product} and sells it no more; bring it back in Polar: polar products update <id> --data '{{\"is_archived\":false}}'",
    cause: "A key of `polar.products` is the external ID of a product that was archived in Polar.",
    fix: "Bring the product back in Polar, or take it out of `polar.products` and of the pages that sell it.",
  },
  HAMUR_E7227: {
    title: "A Polar product is not a subscription",
    message:
      "Polar's {server} sells product {product} once and not as a subscription; make a recurring product with that external ID in Polar, or take its interval out of polar.products",
    cause:
      "`changePlan` moves a subscription to a product with an `interval` in `polar.products`, and Polar sells that product once.",
    fix: "Give the external ID to a recurring product in Polar, or take `interval` out of the product in `polar.products` and sell it with `startCheckout`.",
  },
  HAMUR_E7228: {
    title: "hamur polar is run with the fake Polar",
    message: 'hamur polar reads Polar, and polar.server is "fake"; use --prod, or set "sandbox"',
    cause:
      "`hamur polar` uses the config of `hamur dev`, where `polar.server` is the fake until it is set. The fake is made from the config, so there is nothing to compare or to read.",
    fix: 'Add `--prod` for the server a build uses, or set `polar.server` to `"sandbox"`.',
  },
  HAMUR_E7229: {
    title: "hamur polar runs in an app without polar() in use",
    message: "hamur polar needs @hamur/polar: bun add @hamur/polar, then add polar() to use",
    cause: "`hamur polar` is run, and `@hamur/polar` is not in the app's `use`.",
    fix: "Install `@hamur/polar` and add `polar()` to `use`.",
  },
  HAMUR_E7230: {
    title: "hamur polar sync cannot reach a D1 database",
    message:
      "hamur polar sync cannot open the d1 database of the deployed Worker; run the task there through tasks.http: POST /_hamur/tasks/polar:sync{payload}",
    cause: "The `default` connection is `d1`, a binding that exists only in the deployed Worker.",
    fix: 'Set `tasks.http` and post to the task `polar:sync`. With the payload `{ "all": true }` it lists every customer, and the schedule reads them.',
  },
  HAMUR_E7231: {
    title: "A seat needs a buyer",
    message: "startCheckout cannot sell a seat of {product} to a guest",
    cause: "A guest has no account to receive the seat.",
    fix: "Ask the buyer to sign in before starting the checkout.",
  },
  HAMUR_W7232: {
    title: "The price type and the product options differ",
    message: "the price of {product} and polar.products disagree on how it is counted",
    cause: "The price and the product disagree about selling by the seat, by the unit or for one.",
    fix: "Compare the current prices in Polar with `per` in the product options.",
  },
  HAMUR_W7233: {
    title: "A team still needs its owner",
    message: "Polar needs another owner before the former owner can leave the team",
    cause: "Polar keeps the last owner of a customer.",
    fix: "Give another team member the owner role in Polar.",
  },
  HAMUR_W7234: {
    title: "The first seat needs a manual assignment",
    message:
      "the first seat of checkout {checkout} could not be assigned. Check the seats and member address in Polar and assign the seat manually",
    cause: "No seat is free, the address belongs to another member or the member is no longer available.",
    fix: "Check the seat holders and the member address in Polar. Assign the seat to the intended person there.",
  },
  HAMUR_W7235: {
    title: "A refunded subscription may still renew",
    message:
      "order {order} was refunded but its subscription may still renew. Retry the same refund to end the subscription",
    cause: "Polar accepted the refund, but the separate request to end the subscription failed.",
    fix: "Retry refundOrder with the same ID and revoke set to true, or end the subscription in Polar.",
  },
  HAMUR_W7236: {
    title: "A one-time refund left benefits open",
    message: "order {order} was already refunded without revoking its benefits. End access in Polar",
    cause: "Polar can revoke one-time benefits only when issuing the refund.",
    fix: "Revoke the benefits in Polar. Do not send another refund.",
  },
  HAMUR_E7237: {
    title: "A quantity needs a counted product",
    message: "{product} is not sold by seat or unit",
    cause: "A quantity was given for a flat product.",
    fix: 'Omit the quantity or configure the product with `per: "seat"` or `per: "unit"` to match its price.',
  },
  HAMUR_W7238: {
    title: "A seat could not be reassigned",
    message:
      "seat for purchase {purchase} could not be reassigned. Check the places in Polar and give the seat manually",
    cause: "Polar refused the assignment or the place was taken during a retry.",
    fix: "Check the seat list and assign a free place in Polar.",
  },
  HAMUR_W7239: {
    title: "A dispute needs a response",
    message: "dispute {dispute} needs a response in Polar by {deadline}",
    cause: "The cardholder disputed a payment.",
    fix: "Submit evidence in the Polar dashboard before the deadline.",
  },
} as const satisfies Record<string, DiagnosticRow>
