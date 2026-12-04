import { describe, expect, test } from "bun:test"
import { fixture, request, stubFetch } from "../../test/fixtures.ts"
import { fontshare, fontshareParam } from "./fontshare.ts"

describe("the fontshare provider", () => {
  const url = "https://api.fontshare.com/v2/css?f[]=satoshi@400;700&display=swap"

  test("parses the recorded answer; a protocol-relative URL gets https", async () => {
    const { fetch } = stubFetch({ [url]: [200, fixture("fontshare-satoshi.css")] })
    const result = await fontshare.resolveFont(
      "Satoshi",
      request(fetch, { weights: ["400", "700"], formats: ["woff2", "woff", "ttf"] }),
    )
    expect(result!.fonts.map((face) => face.weight)).toEqual(["400", "700"])
    expect(result!.fonts[0]!.src.map((entry) => ("format" in entry ? entry.format : ""))).toEqual([
      "woff2",
      "woff",
      "ttf",
    ])
    expect(result!.fonts[0]!.src[0]).toMatchObject({
      url: expect.stringMatching(/^https:\/\/cdn\.fontshare\.com\/wf\/.+\.woff2$/),
    })
  })

  test("an empty answer means the family is not there", async () => {
    const { fetch } = stubFetch({ "https://api.fontshare.com/v2/css?f[]=nope@400&display=swap": [200, ""] })
    expect(await fontshare.resolveFont("Nope", request(fetch))).toBeUndefined()
  })

  test("the parameter", () => {
    expect(fontshareParam("Satoshi", { weights: ["400", "700"], styles: ["normal", "italic"] })).toBe(
      "satoshi@400;400i;700;700i",
    )
    expect(fontshareParam("Clash Display", { weights: ["200 700"], styles: ["normal"] })).toBe("clash-display@200..700")
  })
})
