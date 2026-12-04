import { afterEach, expect, test } from "bun:test"
import { setRuntimeEnv, useRuntimeEnv } from "./runtime-env.ts"

afterEach(() => {
  setRuntimeEnv(undefined)
  delete (globalThis as { Netlify?: unknown }).Netlify
})

test("without a preset provider useRuntimeEnv() is process.env, at module scope and live", () => {
  expect(useRuntimeEnv()).toBe(process.env as never)
  process.env.HAMUR_TEST_RUNTIME_ENV = "yes"
  expect((useRuntimeEnv() as Record<string, unknown>).HAMUR_TEST_RUNTIME_ENV).toBe("yes")
  delete process.env.HAMUR_TEST_RUNTIME_ENV
})

test("the netlify entry reads Netlify.env.toObject(), and process.env where Netlify is absent", async () => {
  await import("../presets/netlify-env.ts")
  expect(useRuntimeEnv()).toBe(process.env as never)
  ;(globalThis as { Netlify?: unknown }).Netlify = { env: { toObject: () => ({ SITE: "x" }) } }
  setRuntimeEnv((await import("../presets/netlify-env.ts")).netlifyEnv)
  expect(useRuntimeEnv()).toEqual({ SITE: "x" } as never)
})
