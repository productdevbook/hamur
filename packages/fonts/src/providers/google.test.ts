import { describe, expect, test } from "bun:test"
import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createFontFiles } from "../build/files.ts"
import { fixture, request, stubFetch } from "../../test/fixtures.ts"
import { google, googleFamilyParam } from "./google.ts"
import { googleicons } from "./googleicons.ts"
import { parseFontFaces } from "./css.ts"
import { trackDirectory } from "../../../../tests/utils/processes.ts"

const URL_400_700 = "https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap"

describe("the google provider", () => {
  test("parses the recorded CSS2 answer into faces, one per subset", async () => {
    const { fetch, recorded } = stubFetch({ [URL_400_700]: [200, fixture("google-inter.css")] })
    const result = await google.resolveFont("Inter", request(fetch, { weights: ["400", "700"] }))
    const faces = result!.fonts
    expect(faces.map((face) => `${face.subset}:${face.weight}`)).toEqual([
      "latin-ext:400",
      "latin:400",
      "latin-ext:700",
      "latin:700",
    ])
    expect(faces[1]).toEqual({
      src: [
        { url: expect.stringMatching(/^https:\/\/fonts\.gstatic\.com\/s\/inter\/v\d+\/.+\.woff2$/), format: "woff2" },
      ],
      weight: "400",
      style: "normal",
      display: "swap",
      unicodeRange: expect.stringMatching(/^U\+0000-00FF/),
      subset: "latin",
    })
    expect(recorded.headers[0]!["user-agent"]).toMatch(/Chrome\/\d+/)
  })

  test("the comment before a rule is its subset, a numbered slice included", () => {
    const css =
      "/* [0] */ @font-face { font-family: 'Noto Sans JP'; src: url(https://x/a.woff2) format('woff2'); } /* latin */ @font-face { font-family: 'Noto Sans JP'; src: url(https://x/b.woff2) format('woff2'); }"
    expect(parseFontFaces(css).map(({ face }) => face.subset)).toEqual(["[0]", "latin"])
  })

  test('weights: ["100 900"] asks the variable axis and the answer keeps its range', async () => {
    const url = "https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap"
    const variable = fixture("google-inter.css").replace(/font-weight: \d+;/g, "font-weight: 100 900;")
    const { fetch, recorded } = stubFetch({ [url]: [200, variable] })
    const result = await google.resolveFont("Inter", request(fetch, { weights: ["100 900"] }))
    expect(recorded.urls).toEqual([url])
    expect(result!.fonts.map((face) => face.weight)).toEqual(Array(4).fill("100 900"))
  })

  test("the family parameter sorts axes and tuples as the API requires", () => {
    expect(googleFamilyParam("Open Sans", { weights: ["700", "400"], styles: ["normal"] })).toBe(
      "Open+Sans:wght@400;700",
    )
    expect(googleFamilyParam("Inter", { weights: ["100 900"], styles: ["normal", "italic"] })).toBe(
      "Inter:ital,wght@0,100..900;1,100..900",
    )
    expect(googleFamilyParam("Inter", { weights: ["400"], styles: ["italic"] })).toBe("Inter:ital,wght@1,400")
  })

  test("an answer of 400 or 404 means the family is not there", async () => {
    const url = "https://fonts.googleapis.com/css2?family=Nope:wght@400&display=swap"
    expect(await google.resolveFont("Nope", request(stubFetch({ [url]: [400, "<html>"] }).fetch))).toBeUndefined()
    expect(await google.resolveFont("Nope", request(stubFetch({ [url]: [404, ""] }).fetch))).toBeUndefined()
  })

  test("another status and a network error throw", async () => {
    const url = "https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap"
    await expect(google.resolveFont("Inter", request(stubFetch({ [url]: [503, ""] }).fetch))).rejects.toThrow(
      "fonts.googleapis.com answered 503",
    )
    await expect(
      google.resolveFont("Inter", request(stubFetch({ [url]: new Error("getaddrinfo ENOTFOUND") }).fetch)),
    ).rejects.toThrow("getaddrinfo ENOTFOUND")
  })
})

describe("glyphs", () => {
  test("text= holds each character once, URL-encoded, on google and googleicons", async () => {
    const gUrl = "https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap&text=Helo%20%C3%BC"
    const g = stubFetch({ [gUrl]: [200, fixture("google-inter.css")] })
    await google.resolveFont("Inter", request(g.fetch, { glyphs: "Hello ü" }))
    expect(g.recorded.urls).toEqual([gUrl])
    const iUrl = "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&display=swap&text=home"
    const i = stubFetch({ [iUrl]: [200, fixture("googleicons-material-symbols-outlined.css")] })
    await googleicons.resolveFont("Material Symbols Outlined", request(i.fetch, { glyphs: "home" }))
    expect(i.recorded.urls).toEqual([iUrl])
  })

  test("an empty glyphs string adds no text=", async () => {
    const url = "https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap"
    const { fetch, recorded } = stubFetch({ [url]: [200, fixture("google-inter.css")] })
    await google.resolveFont("Inter", request(fetch, { glyphs: "" }))
    expect(recorded.urls).toEqual([url])
  })
})

describe("the googleicons provider", () => {
  const url = "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&display=swap"

  test("parses the recorded icon font", async () => {
    const { fetch } = stubFetch({ [url]: [200, fixture("googleicons-material-symbols-outlined.css")] })
    const result = await googleicons.resolveFont("Material Symbols Outlined", request(fetch))
    expect(result!.fonts).toHaveLength(1)
    expect(result!.fonts[0]).toMatchObject({ weight: "400", style: "normal", src: [{ format: "woff2" }] })
  })

  test('glyphs "home search" asks one text= of its characters and yields one downloadable face', async () => {
    const asked = "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&display=swap&text=home%20sarc"
    const { fetch, recorded } = stubFetch({ [asked]: [200, fixture("googleicons-material-symbols-outlined.css")] })
    const result = await googleicons.resolveFont("Material Symbols Outlined", request(fetch, { glyphs: "home search" }))
    expect(recorded.urls).toEqual([asked])
    expect(result!.fonts).toHaveLength(1)
    const downloaded: string[] = []
    const files = createFontFiles(
      trackDirectory(await mkdtemp(join(tmpdir(), "fonts-icons-"))),
      (problem) => void downloaded.push(problem.error.text),
      false,
    )
    const original = globalThis.fetch
    globalThis.fetch = (async (input: Request | string | URL) => {
      downloaded.push(String(input))
      return new Response(new Uint8Array(10))
    }) as typeof fetch
    try {
      const [face] = await files.localize("Material Symbols Outlined", result!.fonts, "home search")
      expect(downloaded).toHaveLength(1)
      expect(face!.src[0]).toMatchObject({
        url: expect.stringMatching(/material-symbols-outlined-400-normal-g[0-9a-f]{8}\.woff2$/),
      })
    } finally {
      globalThis.fetch = original
    }
  })

  test("a family that is not an icon font is not asked for", async () => {
    const { fetch, recorded } = stubFetch({})
    expect(await googleicons.resolveFont("Inter", request(fetch))).toBeUndefined()
    expect(recorded.urls).toEqual([])
  })
})
