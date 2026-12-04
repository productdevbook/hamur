import { expect, test } from "bun:test"
import { useRuntimeConfig } from "./config.ts"
import { createEvent } from "./event.ts"

test("useRuntimeConfig returns the config the event was created with, private keys included", () => {
  const runtimeConfig = { apiSecret: "s", public: { apiBase: "/api" } }
  const event = createEvent(new Request("http://x/"), { runtimeConfig })
  expect(useRuntimeConfig(event)).toBe(runtimeConfig)
})

test("an event without a config reads an empty public part", () => {
  expect(useRuntimeConfig(createEvent(new Request("http://x/")))).toEqual({ public: {} })
})
