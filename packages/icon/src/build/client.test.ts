import { describe, expect, test } from "bun:test"
import type { IconifyJSON } from "../types.ts"
import { bundleSizeError, createClientBundle } from "./client.ts"

const MDI: IconifyJSON = {
  prefix: "mdi",
  width: 24,
  height: 24,
  icons: { home: { body: "<path d='M0 0'/>" }, account: { body: "<path d='M1 1'/>" } },
  aliases: { house: { parent: "home" } },
}

describe("createClientBundle", () => {
  test("holds each found icon, resolved, by prefix", () => {
    const names = new Map([
      ["mdi:home", "app/pages/index.tsx"],
      ["mdi:house", "icon.clientBundle.icons"],
    ])
    expect(createClientBundle(names, { mdi: MDI }).payload).toEqual({
      mdi: {
        icons: {
          home: { body: "<path d='M0 0'/>", width: 24, height: 24 },
          house: { body: "<path d='M0 0'/>", width: 24, height: 24 },
        },
      },
    })
  })

  test("an icon the collection lacks is a warning naming the file, and is left out", () => {
    const bundle = createClientBundle(new Map([["mdi:nope", "app/pages/index.tsx"]]), { mdi: MDI })
    expect(bundle.warnings).toEqual(['[icon] "mdi:nope" (app/pages/index.tsx) is not in the mdi collection'])
    expect(bundle.payload).toEqual({})
  })

  test("a listed icon names icon.clientBundle.icons", () => {
    expect(createClientBundle(new Map([["mdi:nope", "icon.clientBundle.icons"]]), { mdi: MDI }).warnings).toEqual([
      '[icon] "mdi:nope" (icon.clientBundle.icons) is not in the mdi collection',
    ])
  })

  test("a prefix with no collection is a warning too", () => {
    expect(createClientBundle(new Map([["toString:x", "a.ts"]]), { mdi: MDI }).warnings).toEqual([
      '[icon] "toString:x" (a.ts) is not in the toString collection',
    ])
  })
})

describe("bundleSizeError", () => {
  const payload = { mdi: { icons: { big: { body: "x".repeat(300 * 1024) } } } }

  test("over the limit fails with the size in KB rounded up and the limit", () => {
    expect(bundleSizeError(payload, 256)?.text).toBe(
      "The icon client bundle is 301 KB, over icon.clientBundle.sizeLimitKb 256",
    )
  })

  test("within the limit is no error", () => {
    expect(bundleSizeError(payload, 512)).toBeUndefined()
    expect(bundleSizeError({}, 256)).toBeUndefined()
  })
})
