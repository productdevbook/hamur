import { $fetch, setup } from "hamur/test"
import { expect, test } from "bun:test"

setup({
  env: { GREETING_SOURCE: "from setup" },
  overrides: { runtimeConfig: { public: { site: "Overridden" } } },
})

test("env is set over the values of .env.test", async () => {
  expect(await $fetch("/api/greet")).toEqual({ hello: "world", from: "from setup" })
})

test("overrides are merged over hamur.config.ts", async () => {
  expect(await $fetch("/api/site")).toEqual({ site: "Overridden" })
})
