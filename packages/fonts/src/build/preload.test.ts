import { describe, expect, test } from "bun:test"
import { parseFontFaces } from "../providers/css.ts"
import { insertFontPreloads } from "../server/preload.ts"
import { createPreloadNames, preloadedFaces } from "./preload.ts"

const face = (subset: string | undefined, url = `/f/${subset}.woff2`) => ({
  src: [{ url }],
  ...(subset ? { subset } : {}),
})

describe("preloadedFaces", () => {
  test("keeps the latin faces, else the first of subsets, and faces with no subset", () => {
    expect(
      preloadedFaces([face("latin-ext"), face("latin"), face("cyrillic")], ["latin", "latin-ext"]).map((f) => f.subset),
    ).toEqual(["latin"])
    expect(
      preloadedFaces([face("latin-ext"), face("cyrillic")], ["cyrillic", "latin-ext"]).map((f) => f.subset),
    ).toEqual(["cyrillic"])
    expect(preloadedFaces([face(undefined)], ["latin"])).toHaveLength(1)
  })

  test("a slice of a large family, which has a range and no subset name, is not listed", () => {
    const css = [
      ...[0, 1].map(
        (n) => `@font-face { font-family: 'Noto Sans JP'; src: url(https://x/${n}.woff2); unicode-range: U+${n}; }`,
      ),
      "/* latin */ @font-face { font-family: 'Noto Sans JP'; src: url(https://x/latin.woff2); unicode-range: U+0000-00FF; }",
    ].join("\n")
    const faces = parseFontFaces(css).map(({ face }) => face)
    expect(preloadedFaces(faces, ["latin"]).map((f) => f.subset)).toEqual(["latin"])
    expect(preloadedFaces(faces.slice(0, 2), ["japanese"])).toEqual([])
  })

  test("a file name is matched with and without the hash the build appends", () => {
    const names = createPreloadNames()
    names.add(
      [
        face("latin", "/cache/inter-400-normal-latin.woff2"),
        face("latin-ext", "/cache/inter-400-normal-latin-ext.woff2"),
      ],
      ["latin"],
    )
    expect(names.has("inter-400-normal-latin-a1b2c3d4.woff2")).toBe(true)
    expect(names.has("inter-400-normal-latin.woff2")).toBe(true)
    expect(names.has("inter-400-normal-latin-ext-a1b2c3d4.woff2")).toBe(false)
  })
})

describe("insertFontPreloads", () => {
  const table = {
    "/_hamur/a.css": ["/_hamur/x.woff2", "/_hamur/y.woff2"],
    "/_hamur/b.css": ["/_hamur/y.woff2", "https://cdn.test/z.woff"],
    "/_hamur/c.css": ["data:font/woff2;base64,AAAA", "/_hamur/q.bin"],
  }

  test("writes each URL once before the first stylesheet, for links and inlined styles", () => {
    const head = [
      "<title>t</title>",
      '<link rel="modulepreload" href="/_hamur/e.js">',
      '<style data-hamur-href="/_hamur/a.css">a{}</style>',
      '<link rel="stylesheet" href="/_hamur/b.css" data-hamur-css>',
    ]
    insertFontPreloads(head, table)
    expect(head.slice(2, 6)).toEqual([
      '<link rel="preload" as="font" type="font/woff2" href="/_hamur/x.woff2" crossorigin>',
      '<link rel="preload" as="font" type="font/woff2" href="/_hamur/y.woff2" crossorigin>',
      '<link rel="preload" as="font" type="font/woff" href="https://cdn.test/z.woff" crossorigin>',
      '<style data-hamur-href="/_hamur/a.css">a{}</style>',
    ])
    expect(head).toHaveLength(7)
  })

  test("finds the fonts of a stylesheet pinned to a Vercel deployment, whose own font URLs are not pinned", () => {
    for (const sheet of [
      '<link rel="stylesheet" href="/_hamur/a.css?dpl=dpl_1">',
      '<style data-hamur-href="/_hamur/a.css?dpl=dpl_1">a{}</style>',
    ]) {
      const head = [sheet]
      insertFontPreloads(head, table)
      expect(head).toEqual([
        '<link rel="preload" as="font" type="font/woff2" href="/_hamur/x.woff2" crossorigin>',
        '<link rel="preload" as="font" type="font/woff2" href="/_hamur/y.woff2" crossorigin>',
        sheet,
      ])
    }
  })

  test("writes nothing for a data: URL, an unknown type, a stylesheet outside the table or a head with no stylesheet", () => {
    const head = [
      '<link rel="stylesheet" href="/_hamur/c.css">',
      '<link rel="stylesheet" href="/other.css">',
      '<link rel="preload" href="/_hamur/a.css">',
    ]
    insertFontPreloads(head, table)
    expect(head).toHaveLength(3)
    const none = ['<link rel="preload" href="/_hamur/a.css">']
    insertFontPreloads(none, table)
    expect(none).toHaveLength(1)
  })
})
