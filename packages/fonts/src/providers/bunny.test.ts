import { describe, expect, test } from "bun:test"
import { fixture, request, stubFetch } from "../../test/fixtures.ts"
import { bunny, bunnyFamilyParam } from "./bunny.ts"

describe("the bunny provider", () => {
  const url = "https://fonts.bunny.net/css?family=inter:400,700"

  test("parses the recorded answer; the subset, formats and range come from the rule", async () => {
    const { fetch } = stubFetch({ [url]: [200, fixture("bunny-inter.css")] })
    const result = await bunny.resolveFont(
      "Inter",
      request(fetch, { weights: ["400", "700"], formats: ["woff2", "woff"] }),
    )
    const latin = result!.fonts.find((face) => face.subset === "latin" && face.weight === "700")!
    expect(latin.src).toEqual([
      { url: "https://fonts.bunny.net/inter/files/inter-latin-700-normal.woff2", format: "woff2" },
      { url: "https://fonts.bunny.net/inter/files/inter-latin-700-normal.woff", format: "woff" },
    ])
    expect(latin.unicodeRange).toMatch(/^U\+0000-00FF/)
    expect(result!.fonts.map((face) => face.subset)).not.toContain("greek")
    expect(result!.fonts.map((face) => face.subset)).not.toContain("cyrillic")
  })

  test("formats not asked for are dropped from the sources", async () => {
    const { fetch } = stubFetch({ [url]: [200, fixture("bunny-inter.css")] })
    const result = await bunny.resolveFont("Inter", request(fetch, { weights: ["400", "700"] }))
    expect(result!.fonts.every((face) => face.src.length === 1)).toBe(true)
  })

  test("the family parameter", () => {
    expect(bunnyFamilyParam("Fira Code", { weights: ["400", "700"], styles: ["normal", "italic"] })).toBe(
      "fira-code:400,400i,700,700i",
    )
    expect(bunnyFamilyParam("Inter", { weights: ["300 500"], styles: ["normal"] })).toBe("inter:300,400,500")
  })

  test("Bunny's error comment means the family is not there", async () => {
    const { fetch } = stubFetch({
      "https://fonts.bunny.net/css?family=nope:400": [
        200,
        "/*\n    Error: API Error \n    Details: No families available that meet your request's parameters. \n*/",
      ],
    })
    expect(await bunny.resolveFont("Nope", request(fetch))).toBeUndefined()
  })

  test("a server error throws", async () => {
    await expect(
      bunny.resolveFont(
        "Inter",
        request(stubFetch({ "https://fonts.bunny.net/css?family=inter:400": [500, ""] }).fetch),
      ),
    ).rejects.toThrow("fonts.bunny.net answered 500")
  })
})
