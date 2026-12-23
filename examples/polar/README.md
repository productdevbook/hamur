# polar

A shop on React (`@hamur/adapter-react`) that sells one plan and one thing with `@hamur/polar`: a monthly plan that opens the reports, and a handbook that is paid once. It runs on the fake Polar of the module, so it needs no account and no variable. The guide is [Payments with Polar](https://github.com/productdevbook/hamur/blob/main/apps/web/content/10.9-polar.md).

| URL         | What                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| `/`         | the home page; links to what the visitor has, and to the prices of what they have not                                    |
| `/pricing`  | the two products with the prices Polar has, and a form for each that posts to `buyPro` or `buyHandbook`                  |
| `/account`  | the plan with its next payment, and **Manage billing**, which opens the portal                                           |
| `/reports`  | needs the benefit `pro`: `requireAccess("pro")` guards the page in `server/index.ts` and the data in `server/reports.ts` |
| `/handbook` | needs the benefit `handbook`                                                                                             |
| `/login`    | a password form; the demo account is `ada@buyer.test` with the password `analytical-engine`                              |

`server/listeners/send-handbook.ts` hears of each paid order and writes a row of `parcels` for a handbook, once for an order however often it is told.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev   # http://localhost:3000; log in, buy, and press Pay on the page of the fake
bun test      # builds the app, buys both and ends the plan
```

The [devtools](https://github.com/productdevbook/hamur/blob/main/apps/web/content/12.75-devtools.md) have a **Polar** tab that renews the plan, fails its payment and refunds.

- **With Polar's sandbox:** put `POLAR_ACCESS_TOKEN` and `POLAR_WEBHOOK_SECRET` in `.env.sandbox` (git-ignored), give the demo account in `server/users.ts` an address that takes mail, and run `bunx hamur dev --mode sandbox`. The guide says how to make the products and the secret.
- **A build** talks to the real Polar: `bun run build` and `bun run preview` need both variables, `HAMUR_KEY` and an address of your own in `site.url`.
- The data is in `.data/` and `.hamur/polar/` of this folder; delete them to start again.
