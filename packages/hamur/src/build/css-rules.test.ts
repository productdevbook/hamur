import { describe, expect, test } from "bun:test"
import { LOST } from "../../../../tests/utils/css-cases.ts"
import { CSS_TARGET } from "./css-targets.ts"

async function bundle(css: string, minify = true): Promise<string> {
  const result = await Bun.build({
    entrypoints: ["/app/a.css"],
    files: { "/app/a.css": css },
    minify,
    cssTarget: CSS_TARGET,
  })
  return (await result.outputs[0]!.text()).trim()
}

const declarations = (css: string) =>
  new Set(css.replace(/\s/g, "").match(/--\w:\d|z-index:\d|cursor:\w+|color:red|color:#fff|top:0/g))

const RANGES: Array<[string, string]> = [
  ["(width < 80rem)", "(max-width:calc(80rem - .02px))"],
  ["(width<1280px)", "(max-width:1279.98px)"],
  ["(80rem > width)", "(max-width:calc(80rem - .02px))"],
  ["(width > 80rem)", "(min-width:calc(80rem + .02px))"],
  ["(height > 0)", "(min-height:.02px)"],
  ["(40rem < width < 80rem)", "(min-width:calc(40rem + .02px)) and (max-width:calc(80rem - .02px))"],
  ["(40rem <= width < 80rem)", "(min-width:40rem) and (max-width:calc(80rem - .02px))"],
  ["screen and (width < calc(10px + 2rem))", "screen and (max-width:calc(9.98px + 2rem))"],
  ["(width <= 80rem)", "(max-width:80rem)"],
]

const media = async (css: string) => /@media (.*?)\{/.exec(await bundle(css))![1]!
const rule = (query: string) => `@media ${query}{.a{color:red}}`

describe("Bun on its own keeps every rule (oven-sh/bun#47025, oven-sh/bun#50069)", () => {
  for (const [name, css] of LOST)
    for (const minify of [false, true])
      test(`${name}${minify ? ", minified" : ""}`, async () => {
        expect(declarations(await bundle(css, minify))).toEqual(declarations(css))
      })

  test("the last of three rules still overrides the one between", async () => {
    const text = await bundle(".d{--a:1}.x{--a:2}.d{--a:3}")
    expect(text).toContain(".x{--a:2}")
    expect(text).toEndWith(".d{--a:3}")
  })
})

describe("Bun on its own reads a / in an @supports condition (oven-sh/bun#48299)", () => {
  for (const condition of ['(content: counter(line) / "")', "(aspect-ratio: 1 / 1)", "not (grid-area: 1 / 2)"])
    for (const minify of [false, true])
      test(`${condition}${minify ? ", minified" : ""}`, async () => {
        const text = await bundle(`@supports ${condition}{h1::before{content:counter(line) / ""}}`, minify)
        expect(text).toContain(`@supports ${condition}`)
        expect(text.replace(/\s/g, "")).toContain('content:counter(line)/""')
      })
})

describe("Bun on its own writes a strict media range off its bound", () => {
  for (const [query, out] of RANGES) test(query, async () => expect(await media(rule(query))).toBe(out))
})
