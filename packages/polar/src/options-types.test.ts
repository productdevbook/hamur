import { expect, test } from "bun:test"
import { defineConfig, env } from "hamur"
import polar from "./index.ts"

function typeChecks() {
  const configured = defineConfig(() => ({
    use: [
      polar({
        products: { pro: { interval: "month", benefits: ["pro"] } },
        meters: ["api-calls"],
        accessToken: env("POLAR_ACCESS_TOKEN"),
        redirect: { account: "/home" },
      }),
    ],
  }))
  // @ts-expect-error a product says its benefits
  polar({ products: { pro: {} } })
  // @ts-expect-error a secret is an env() reference
  polar({ products: {}, accessToken: "polar_oat_abc" })
  // @ts-expect-error the servers are production, sandbox and fake
  polar({ products: {}, server: "test" })
  return configured
}

test("the options of polar are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
