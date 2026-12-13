import { afterEach, expect, test } from "bun:test"
import { setEnvValues } from "../../runtime/env.ts"
import { env } from "../../shared/env-ref.ts"
import { readEnvSecret, readSecret } from "./secrets.ts"

afterEach(() => setEnvValues({}))

test("an env secret that is not set, not a string, or neither a string nor env is refused with its code", () => {
  setEnvValues({})
  expect(() => readEnvSecret(env("TOKEN"), "a.b")).toThrow('HAMUR_E2250 a.b reads env "TOKEN", which is not set')
  setEnvValues({ TOKEN: ["x"] })
  expect(() => readEnvSecret(env("TOKEN"), "a.b")).toThrow(
    'HAMUR_E2251 a.b reads env "TOKEN", which is an array, not a string',
  )
  expect(() => readSecret(5, "a.b")).toThrow('HAMUR_E2252 a.b must be a string or env("NAME")')
})
