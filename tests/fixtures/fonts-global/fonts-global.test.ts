import { expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture } from "../../utils/app.ts"
import { outputText } from "../../utils/vite-compat.ts"

test("a family with global: true gets its faces in the built CSS with no CSS naming it, with every configured descriptor", async () => {
  const app = await buildFixture("fonts-global")
  try {
    // Bun's minifier writes family names as escaped identifiers, so quotes and backslashes are dropped before matching.
    const css = (await outputText(join(app.root, ".output/public/_hamur"))).replace(/\s+/g, "").replace(/["\\]/g, "")
    const face = /@font-face\{font-family:Alpha;[^}]*\}/.exec(css)?.[0]
    expect(face).toBeDefined()
    expect(face).toMatch(/src:url\(\/_hamur\/Alpha-400-[0-9a-z]+\.woff2\)format\(woff2\)/)
    expect(face).toContain("font-stretch:75%125%")
    expect(face).toMatch(/unicode-range:U\+(?:0000-00FF|\?\?)/i)
    expect(face).toContain("font-display:optional")
    expect(face).toContain("font-feature-settings:liga0")
    expect(face).toContain("font-variation-settings:wght400")
  } finally {
    await app.close()
  }
}, 120_000)
