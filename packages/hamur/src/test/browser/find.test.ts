import { afterAll, describe, expect, test } from "bun:test"
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { activeApp } from "../app.ts"
import { keyEvent } from "./cdp.ts"
import { findChrome, hasBrowser } from "./find.ts"
import { createPage } from "./page.ts"

const dir = mkdtempSync(join(tmpdir(), "hamur-find-chrome-"))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const fake = (name: string) => {
  const file = join(dir, name)
  writeFileSync(file, "#!/bin/sh\n")
  chmodSync(file, 0o755)
  return file
}

const KEYS = ["BUN_CHROME_PATH", "CHROME_PATH", "PATH"] as const

/** Runs `body` with only `env` of the lookup's variables set, then puts each one back. */
async function withEnv(env: Partial<Record<(typeof KEYS)[number], string>>, body: () => unknown): Promise<void> {
  const saved = new Map<string, string | undefined>(KEYS.map((key) => [key, process.env[key]]))
  for (const key of KEYS) {
    const value = env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    await body()
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

const bundled = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].some((file) => existsSync(file))
const empty = mkdtempSync(join(dir, "empty-"))

describe("the Chrome lookup", () => {
  test("BUN_CHROME_PATH comes before CHROME_PATH and PATH", async () => {
    const bun = fake("bun-chrome")
    const chrome = fake("chrome-path")
    const onPath = mkdtempSync(join(dir, "path-"))
    writeFileSync(join(onPath, "google-chrome"), "#!/bin/sh\n")
    chmodSync(join(onPath, "google-chrome"), 0o755)
    await withEnv({ BUN_CHROME_PATH: bun, CHROME_PATH: chrome, PATH: onPath }, () => expect(findChrome()).toBe(bun))
    await withEnv({ CHROME_PATH: chrome, PATH: onPath }, () => expect(findChrome()).toBe(chrome))
    await withEnv({ PATH: onPath }, () => expect(findChrome()).toBe(join(onPath, "google-chrome")))
  })

  test("a variable that names no executable falls through to the next place", async () => {
    const chrome = fake("only-chrome")
    await withEnv({ BUN_CHROME_PATH: join(dir, "missing"), CHROME_PATH: chrome, PATH: empty }, () =>
      expect(findChrome()).toBe(chrome),
    )
  })

  test.skipIf(bundled)("with no browser hasBrowser() is false and createPage throws the no-browser error", async () => {
    await withEnv({ PATH: empty }, async () => {
      expect(findChrome()).toBeUndefined()
      expect(hasBrowser()).toBe(false)
      expect(hasBrowser("cdp")).toBe(false)
      await expect(createPage()).rejects.toThrow(
        "HAMUR_E1331 hamur/test: no browser found; set BUN_CHROME_PATH or install Chrome",
      )
      await expect(createPage(undefined, { backend: "cdp" })).rejects.toThrow(
        "HAMUR_E1331 hamur/test: no browser found; set BUN_CHROME_PATH or install Chrome",
      )
    })
  })

  test('hasBrowser("webkit") is true on macOS only', () => {
    expect(hasBrowser("webkit")).toBe(process.platform === "darwin")
  })
})

describe("createPage", () => {
  test("a backend other than chrome, webkit or cdp throws before any browser starts", async () => {
    await expect(createPage(undefined, { backend: "firefox" as "cdp" })).rejects.toThrow(
      'HAMUR_E1330 hamur/test: backend must be "chrome", "webkit" or "cdp" (got "firefox")',
    )
    expect(() => hasBrowser("firefox" as "cdp")).toThrow(
      'HAMUR_E1330 hamur/test: backend must be "chrome", "webkit" or "cdp" (got "firefox")',
    )
  })

  test.skipIf(process.platform === "darwin")("webkit off macOS throws", async () => {
    await expect(createPage(undefined, { backend: "webkit" })).rejects.toThrow(
      'HAMUR_E1330 hamur/test: backend "webkit" runs on macOS only',
    )
  })

  test.skipIf(activeApp() !== undefined)(
    "a relative path without a test app throws before any browser starts",
    async () => {
      await expect(createPage("/")).rejects.toThrow(
        'hamur/test: createPage("/") needs a test app with a port; call setup({ browser: true }) or pass an absolute URL',
      )
    },
  )
})

describe("keys of the CDP client", () => {
  test("a named key, a character and a chord", () => {
    expect(keyEvent("Enter", [])).toEqual({
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      text: "\r",
      modifiers: 0,
    })
    expect(keyEvent("a", ["Shift"])).toEqual({
      key: "a",
      code: "KeyA",
      windowsVirtualKeyCode: 65,
      text: "a",
      modifiers: 8,
    })
    expect(keyEvent("a", ["Meta"])).toEqual({ key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: 4 })
    expect(keyEvent("Space", [])).toMatchObject({ key: " ", code: "Space", text: " " })
  })
})
