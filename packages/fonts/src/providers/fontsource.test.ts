import { describe, expect, test } from "bun:test"
import { fixture, request, stubFetch } from "../../test/fixtures.ts"
import { fontsource, fontsourceId } from "./fontsource.ts"

describe("the fontsource provider", () => {
  const url = "https://api.fontsource.org/v1/fonts/inter"
  const answer = (): [number, string] => [200, fixture("fontsource-inter.json")]

  test("parses the recorded answer into a face per weight, style and subset", async () => {
    const { fetch } = stubFetch({ [url]: answer() })
    const result = await fontsource.resolveFont(
      "Inter",
      request(fetch, { weights: ["400", "700"], formats: ["woff2", "woff"] }),
    )
    expect(result!.fonts.map((face) => `${face.weight}:${face.subset}`)).toEqual([
      "400:latin",
      "400:latin-ext",
      "700:latin",
      "700:latin-ext",
    ])
    expect(result!.fonts[0]).toEqual({
      src: [
        { url: "https://cdn.jsdelivr.net/fontsource/fonts/inter@5.3.0/latin-400-normal.woff2", format: "woff2" },
        { url: "https://cdn.jsdelivr.net/fontsource/fonts/inter@5.3.0/latin-400-normal.woff", format: "woff" },
      ],
      weight: "400",
      style: "normal",
      subset: "latin",
      unicodeRange: expect.stringMatching(/^U\+0000-00FF/),
    })
  })

  test("a weight range takes the static weights inside it; italic is asked by style", async () => {
    const { fetch } = stubFetch({ [url]: answer() })
    const result = await fontsource.resolveFont(
      "Inter",
      request(fetch, { weights: ["300 500"], styles: ["italic"], subsets: ["latin"] }),
    )
    expect(result!.fonts.map((face) => `${face.weight}:${face.style}`)).toEqual(["400:italic"])
  })

  test("a weight the family lacks gives no face, and no face is no answer", async () => {
    const { fetch } = stubFetch({ [url]: answer() })
    expect(await fontsource.resolveFont("Inter", request(fetch, { weights: ["950"] }))).toBeUndefined()
  })

  test("404 means the family is not there and bad JSON throws", async () => {
    expect(
      await fontsource.resolveFont(
        "Nope",
        request(stubFetch({ "https://api.fontsource.org/v1/fonts/nope": [404, "{}"] }).fetch),
      ),
    ).toBeUndefined()
    await expect(fontsource.resolveFont("Inter", request(stubFetch({ [url]: [200, "<html>"] }).fetch))).rejects.toThrow(
      "api.fontsource.org answered something that is not JSON",
    )
  })

  test("the id is the family lower-cased with hyphens", () => {
    expect(fontsourceId("Open Sans")).toBe("open-sans")
  })
})
