import { describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { resolveOptions } from "./options.ts"

const token = { "~env": "POLAR_ACCESS_TOKEN" }
const products = { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: [] } }

const thrown = (input: unknown): string => {
  try {
    resolveOptions(input)
    return ""
  } catch (error) {
    return (error as Error).message
  }
}
const message = (code: `HAMUR_E${number}`, text: string) => diagnostic({ code, message: text }, {})
const invalid = (text: string) => message("HAMUR_E7201", text)

describe("resolveOptions", () => {
  test("fills in the defaults and leaves server to the run", () => {
    expect(resolveOptions({ products })).toEqual({
      products: { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: [] } },
      meters: [],
      redirect: { pricing: "/pricing", account: "/account" },
    })
  })

  test("keeps the count of a product that is paid every few intervals", () => {
    const quarterly = { interval: "month", intervalCount: 3, benefits: [] }
    expect(resolveOptions({ products: { quarterly } }).products as unknown).toEqual({ quarterly })
  })

  test("keeps every option that is set, and the default of the other redirect", () => {
    const given = {
      products,
      meters: ["api-calls"],
      server: "sandbox",
      accessToken: token,
      webhookSecret: { "~env": "POLAR_WEBHOOK_SECRET" },
      customer: "server/customer.ts",
    }
    expect(resolveOptions({ ...given, redirect: { pricing: "/plans?from=wall" } }) as unknown).toEqual({
      ...given,
      redirect: { pricing: "/plans?from=wall", account: "/account" },
    })
  })

  test("a wrong value is a load error naming the option", () => {
    expect(thrown([])).toBe(invalid("polar must be an object (got [])"))
    expect(thrown(undefined)).toBe(
      invalid("polar.products must be an object of products by external ID (got undefined)"),
    )
    expect(thrown({ products, prices: {} })).toBe(
      invalid(
        'a key of polar must be products, meters, server, accessToken, webhookSecret, customer or redirect (got "prices")',
      ),
    )
    expect(thrown({ products: { "": { benefits: [] } } })).toBe(
      invalid('a key of polar.products must be a non-empty string (got "")'),
    )
    expect(thrown({ products: { pro: "month" } })).toBe(
      invalid('polar.products["pro"] must be an object with benefits (got "month")'),
    )
    expect(thrown({ products: { pro: { benefits: [], price: 10 } } })).toBe(
      invalid('a key of polar.products["pro"] must be benefits, interval, intervalCount or per (got "price")'),
    )
    expect(thrown({ products: { pro: {} } })).toBe(
      invalid('polar.products["pro"].benefits must be an array of external IDs (got undefined)'),
    )
    expect(thrown({ products: { pro: { benefits: [1] } } })).toBe(
      invalid('an entry of polar.products["pro"].benefits must be a non-empty string (got 1)'),
    )
    expect(thrown({ products: { pro: { benefits: [], interval: "monthly" } } })).toBe(
      invalid('polar.products["pro"].interval must be "day", "week", "month" or "year" (got "monthly")'),
    )
    for (const intervalCount of [0, 1.5, "3"])
      expect(thrown({ products: { pro: { benefits: [], interval: "month", intervalCount } } })).toBe(
        invalid(
          `polar.products["pro"].intervalCount must be a whole number from 1 (got ${JSON.stringify(intervalCount)})`,
        ),
      )
    expect(thrown({ products: { pro: { benefits: [], intervalCount: 3 } } })).toBe(
      invalid(
        'polar.products["pro"].interval must be "day", "week", "month" or "year" beside intervalCount (got undefined)',
      ),
    )
    expect(thrown({ products, meters: "api-calls" })).toBe(
      invalid('polar.meters must be an array of external IDs (got "api-calls")'),
    )
    expect(thrown({ products, server: "test" })).toBe(
      invalid('polar.server must be "production", "sandbox" or "fake" (got "test")'),
    )
    expect(thrown({ products, customer: () => null })).toBe(
      invalid('polar.customer must be the path of a file, such as "server/customer.ts" (got a function)'),
    )
    expect(thrown({ products, redirect: "/pricing" })).toBe(
      invalid('polar.redirect must be an object with pricing and account (got "/pricing")'),
    )
    expect(thrown({ products, redirect: { login: "/login" } })).toBe(
      invalid('a key of polar.redirect must be pricing or account (got "login")'),
    )
  })

  test("a literal secret is refused and not repeated", () => {
    const text = (key: string) =>
      message("HAMUR_E7202", `polar.${key} must be env("NAME"); a secret in the config file ends up in the repository`)
    expect(thrown({ products, accessToken: "polar_oat_abc" })).toBe(text("accessToken"))
    expect(thrown({ products, accessToken: token, webhookSecret: "whsec_abc" })).toBe(text("webhookSecret"))
  })

  test("a redirect that leaves the app is refused", () => {
    for (const address of ["https://example.org", "//example.org", "/\\example.org", "/\t/example.org", "account", ""])
      expect(thrown({ products, redirect: { account: address } })).toBe(
        message(
          "HAMUR_E7213",
          `polar.redirect.account must be a path of the app, such as "/account" (got ${JSON.stringify(address)})`,
        ),
      )
  })
})
