import { afterEach, expect, test } from "bun:test"
import { env } from "../shared/env-ref.ts"
import { resolveRuntimeConfig, stringEnv } from "./config.ts"
import { setEnvValues } from "./env.ts"

afterEach(() => setEnvValues({}))

test("each env reference, at any depth and in a list, takes the value read for its name; the rest stays as written", () => {
  setEnvValues({ API_SECRET: "s3cret", API_BASE: "https://api.example", RETRIES: 3 })
  expect(
    resolveRuntimeConfig({
      apiSecret: env("API_SECRET"),
      retries: env("RETRIES"),
      nested: { list: ["a", env("API_SECRET")], plain: 1 },
      public: { apiBase: env("API_BASE"), title: "Shop" },
    }),
  ).toEqual({
    apiSecret: "s3cret",
    retries: 3,
    nested: { list: ["a", "s3cret"], plain: 1 },
    public: { apiBase: "https://api.example", title: "Shop" },
  })
})

test('a HAMUR_<KEY> variable changes nothing; a key reads the env only through env("NAME")', () => {
  setEnvValues({ HAMUR_API_SECRET: "from-env", HAMUR_PUBLIC_API_BASE: "from-env" })
  expect(resolveRuntimeConfig({ apiSecret: "base", public: { apiBase: "/api" } })).toEqual({
    apiSecret: "base",
    public: { apiBase: "/api" },
  })
})

test("an unset name resolves to undefined, and public defaults to an empty object", () => {
  expect(resolveRuntimeConfig({ apiSecret: env("API_SECRET") })).toEqual({ apiSecret: undefined, public: {} })
})

test("an object with another key beside ~env is a value, not a reference", () => {
  setEnvValues({ A: "1" })
  expect(resolveRuntimeConfig({ x: { "~env": "A", other: 1 }, public: {} })).toEqual({
    x: { "~env": "A", other: 1 },
    public: {},
  })
})

test("stringEnv keeps the string values of a platform env", () => {
  expect(stringEnv({ A: "1", KV: { get() {} }, N: 2 })).toEqual({ A: "1" })
  expect(stringEnv(undefined)).toEqual({})
})
