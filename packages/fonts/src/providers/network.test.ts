import { describe, expect, test } from "bun:test"
import { request } from "../../test/fixtures.ts"
import { bunny } from "./bunny.ts"
import { google } from "./google.ts"

const live = process.env.FONTS_NETWORK ? describe : describe.skip

live("live providers (FONTS_NETWORK=1)", () => {
  for (const provider of [google, bunny]) {
    test(`${provider.name} resolves Inter`, async () => {
      const result = await provider.resolveFont("Inter", request(fetch, { weights: ["400", "700"] }))
      const faces = result!.fonts
      expect(faces.length).toBeGreaterThan(0)
      expect(
        faces.some(
          (face) => face.subset === "latin" && face.src.some((entry) => "url" in entry && entry.url.endsWith(".woff2")),
        ),
      ).toBe(true)
    })
  }
})
