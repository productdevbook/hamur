import { afterEach, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import type { HamurConfig } from "hamur"
import { buildFixture } from "../../../tests/utils/app.ts"
import { outputText } from "../../../tests/utils/vite-compat.ts"
import fonts from "./index.ts"
import { checkPriority } from "./options.ts"
import type { FontProvider } from "./types.ts"

const original = globalThis.fetch
afterEach(() => {
  globalThis.fetch = original
})

const FILE = "https://fonts.example.test/inter.woff2"

function stub(status = 200): void {
  globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
    if (String(input) === FILE) return new Response(status === 200 ? new Uint8Array(5000).fill(7) : "", { status })
    return original(input, init)
  }) as typeof fetch
}

const mine: FontProvider = {
  name: "mine",
  resolveFont: async (family) => ({
    fonts: [{ src: [{ name: family }, { url: FILE, format: "woff2" }], weight: "400", style: "normal" }],
  }),
}

describe("fonts hooks", () => {
  test("a provider added by fonts:providers answers, and fonts:resolved gets the downloaded file paths", async () => {
    stub()
    const seen: Array<{ family: string; faces: unknown[]; files: string[] }> = []
    const app = await buildFixture("fonts-remote", {
      preset: "static",
      config: {
        use: [fonts({ priority: ["mine"], fallbacks: false })],
        hooks: {
          "fonts:providers": (providers) => void (providers.mine = mine),
          "fonts:resolved": (resolved) => void seen.push(resolved),
        },
      },
    })
    try {
      expect(seen).toHaveLength(1)
      expect(seen[0]!.family).toBe("Inter")
      expect(seen[0]!.faces).toHaveLength(1)
      expect(seen[0]!.files).toEqual([join(app.root, "node_modules/.cache/hamur/fonts/files/inter-400-normal.woff2")])
      expect(existsSync(seen[0]!.files[0]!)).toBe(true)
      expect(await outputText(join(app.root, ".output/public/_hamur"))).toContain("local(")
    } finally {
      await app.close()
    }
  }, 120_000)

  test("fonts.localSources: false writes no local()", async () => {
    stub()
    const app = await buildFixture("fonts-remote", {
      preset: "static",
      config: {
        use: [fonts({ priority: ["mine"], fallbacks: false, localSources: false })],
        hooks: { "fonts:providers": (providers) => void (providers.mine = mine) },
      },
    })
    try {
      const text = await outputText(join(app.root, ".output/public/_hamur"))
      expect(text).toContain("@font-face")
      expect(text).not.toContain("local(")
    } finally {
      await app.close()
    }
  }, 120_000)

  test("fonts.throwOnError turns the warning of a failed download into the build error", async () => {
    stub(503)
    const config: HamurConfig = {
      use: [fonts({ priority: ["mine"], fallbacks: false })],
      hooks: { "fonts:providers": (providers) => void (providers.mine = mine) },
    }
    const app = await buildFixture("fonts-remote", { preset: "static", config })
    await app.close()
    await expect(
      buildFixture("fonts-remote", {
        preset: "static",
        config: { ...config, use: [fonts({ priority: ["mine"], fallbacks: false, throwOnError: true })] },
      }),
    ).rejects.toThrow(`Could not download ${FILE}: 503`)
  }, 120_000)

  test("a name added by the hook may be in priority; an unknown one is the load error", () => {
    expect(() => checkPriority(["mine", "google"], ["mine"])).not.toThrow()
    expect(() => checkPriority(["bing"], [])).toThrow(
      'fonts.priority[0] "bing" is not a provider (local, npm, google, bunny, fontshare, fontsource, googleicons, adobe, or a key of fonts.providers)',
    )
  })
})
