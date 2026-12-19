import { afterAll, expect, test } from "bun:test"
import { APP_KEY_NOT_SET, configureAppKey, createAppKey } from "./app-key.ts"
import { derivedCode } from "./derived-code.ts"

const silent = { dev: false, warn: () => {} }
afterAll(() => configureAppKey(undefined, silent))

test("derivedCode is the same for one key and purpose, and another for any other", async () => {
  const [one, two] = [createAppKey(), createAppKey()]
  const codeOf = async (key: string, purpose: `hamur-${string}` = "hamur-test") => {
    configureAppKey(key, silent)
    return derivedCode(purpose)
  }
  const code = await codeOf(one)
  expect(code).toMatch(/^[0-9a-f]{32}$/)
  expect(await codeOf(one)).toBe(code)
  expect(await codeOf(`${one},${two}`)).toBe(code)
  expect(await codeOf(two)).not.toBe(code)
  expect(await codeOf(one, "hamur-other")).not.toBe(code)
})

test("derivedCode throws on a server without the app key", async () => {
  configureAppKey(undefined, silent)
  await expect(derivedCode("hamur-test")).rejects.toThrow(APP_KEY_NOT_SET)
})
