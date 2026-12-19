import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { LOST } from "../../../../tests/utils/css-cases.ts"
import { cssRulesStep, strictRanges } from "./css-rules.ts"
import { CSS_TARGET } from "./css-targets.ts"
import { withChain } from "./transform-chain.ts"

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

describe("a strict media range does not match at its bound", () => {
  for (const [query, out] of RANGES)
    test(query, async () => expect(await media(strictRanges(rule(query)) ?? rule(query))).toBe(out))

  test("a stylesheet without one is left as it is", () => {
    for (const css of [
      ".a > .b{color:red}",
      '.a{content:"@media (width < 1px){"}/* @media (width < 1px){} */.b{background:url(a;{}.png)}',
      "@container (width < 80rem){.a{color:red}}",
      "@media (width <= 80rem) and (min-height: 2px){.a > .b{color:red}}",
    ])
      expect(strictRanges(css)).toBeUndefined()
  })
})

test("the step covers a file no plugin loads, an @import and the CSS a plugin returns for a style block or a Sass file", async () => {
  const css = (name: string) => `@media (width < 80rem){.${name}{color:red}}`
  const loads: Bun.BunPlugin = {
    name: "loads",
    setup(build) {
      build.onResolve({ filter: /^style:/ }, ({ path }) => ({ path: path.slice(6), namespace: "style" }))
      build.onLoad({ filter: /.*/, namespace: "style" }, ({ path }) => ({ contents: css(path[0]!), loader: "css" }))
    },
  }
  const moved: string[] = []
  const step: typeof cssRulesStep = {
    ...cssRulesStep,
    async transform(code, context) {
      const result = await cssRulesStep.transform(code, context)
      if (typeof result === "string") moved.push(/\.(\w)\{/.exec(result)![1]!)
      return result
    },
  }
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-css-rules-"))
  try {
    const entry = join(rootDir, "a.css")
    await Bun.write(join(rootDir, "i.css"), css("i"))
    await Bun.write(
      entry,
      `@import "./i.css";@import "style:v.vue.0.css";@import "style:s.svelte.css";@import "style:c.scss";${css("f")}`,
    )
    const plugins = withChain([step], [loads], { target: "client", dev: false, rootDir })
    await Bun.build({ entrypoints: [entry], plugins, minify: true })
    expect(moved.sort()).toEqual(["c", "f", "i", "s", "v"])
  } finally {
    await rm(rootDir, { recursive: true, force: true })
  }
})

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

describe("Bun on its own, without strictRanges: when all pass, the step goes", () => {
  for (const [query, out] of RANGES) test(query, async () => expect(await media(rule(query))).toBe(out))
})
