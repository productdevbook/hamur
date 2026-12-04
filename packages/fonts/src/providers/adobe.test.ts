import { describe, expect, test } from "bun:test"
import { fixture, request, stubFetch } from "../../test/fixtures.ts"
import { adobe } from "./adobe.ts"

describe("the adobe provider", () => {
  const url = "https://use.typekit.net/abc1def.css"
  const withId = { options: { id: "abc1def" } }

  test("parses a kit (hand-written in Typekit's format): the faces of the family, whatever weights say", async () => {
    const { fetch } = stubFetch({ [url]: [200, fixture("adobe-kit.css")] })
    const result = await adobe.resolveFont(
      "Proxima Nova",
      request(fetch, { ...withId, weights: ["400"], formats: ["woff2"] }),
    )
    expect(result!.fonts.map((face) => `${face.weight}:${face.style}`)).toEqual(["400:normal", "700:italic"])
    expect(result!.fonts[0]!.src.map((entry) => ("format" in entry ? entry.format : ""))).toEqual([
      "woff2",
      "woff",
      "otf",
    ])
    expect(result!.fonts[0]).toMatchObject({ stretch: "normal", display: "auto" })
  })

  test("a family the kit lacks is not there", async () => {
    const { fetch } = stubFetch({ [url]: [200, fixture("adobe-kit.css")] })
    expect(await adobe.resolveFont("Inter", request(fetch, withId))).toBeUndefined()
  })

  test("without a kit id nothing is asked", async () => {
    const { fetch, recorded } = stubFetch({})
    expect(await adobe.resolveFont("Proxima Nova", request(fetch))).toBeUndefined()
    expect(recorded.urls).toEqual([])
  })

  test("a kit that answers 403 throws", async () => {
    await expect(
      adobe.resolveFont("Proxima Nova", request(stubFetch({ [url]: [403, ""] }).fetch, withId)),
    ).rejects.toThrow("use.typekit.net answered 403")
  })
})
