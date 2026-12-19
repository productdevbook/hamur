import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { atLeast } from "../shared/runtimes.ts"
import { cssRulesStep, keepCssRules } from "./css-rules.ts"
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

const kept = (css: string) => bundle(keepCssRules(css) ?? css)

const LOST: Array<[name: string, css: string]> = [
  ["custom properties of :root", ":root{--a:1}.x{color:red}:root{--c:3}"],
  ["custom properties of a class", ".d{--a:1}.x{color:red}.d{--c:3}"],
  ["custom properties beside the same normal property", ".d{--a:1;color:red}.x{top:0}.d{--c:3;color:#fff}"],
  ["properties Bun has no type for", ".d{z-index:1}.x{color:red}.d{cursor:pointer}"],
  ["an important declaration", ".d{color:red!important}.x{top:0}.d{color:#fff}"],
  ["three rules", ".d{--a:1}.x{color:red}.d{--b:2}.y{color:red}.d{--c:3}"],
  ["a layer", "@layer base{.d{--a:1}.x{color:red}.d{--c:3}}"],
  ["a media block", "@media print{.d{--a:1}.x{color:red}.d{--c:3}}"],
  ["a container block", "@container (width>1px){.d{--a:1}.x{color:red}.d{--c:3}}"],
  ["two media blocks in a row", "@media print{.d{--a:1}.x{color:red}}@media print{.d{--c:3}}"],
  ["a selector Bun cannot merge", ".d::-webkit-scrollbar{--a:1}.d::-webkit-scrollbar{--c:3}"],
  ["a selector in a list Bun splits", ".d{--a:1}.x{color:red}.d,.d:has(a){--c:3}"],
  ["@supports blocks in a row", "@supports (color:lab(0 0 0)){.a{color:red}}@supports (color:lab(0 0 0)){.b{top:0}}"],
]

const declarations = (css: string) => css.match(/--\w:\d|z-index:\d|cursor:\w+|color:red|color:#fff|top:0/g)

describe("keepCssRules", () => {
  for (const [name, css] of LOST) {
    test(`${name}: every declaration is built, in its order`, async () => {
      const text = await kept(css)
      expect(text).not.toContain("@media all")
      // A list Bun splits is written once for each part.
      expect(declarations(text)!.filter((found, index, all) => all[index - 1] !== found)).toEqual(
        [...declarations(css)!].filter((found, index, all) => all[index - 1] !== found),
      )
    })
  }

  test("nested rules keep their place", async () => {
    expect(await kept(".p{.d{--a:1}.x{color:red}.d{--c:3}}")).toBe(".p .d{--a:1}.p .x{color:red}.p .d{--c:3}")
  })

  test("the same property twice stays after the rule between, which it overrides", async () => {
    expect(await kept(".d{--a:1}.x{--a:2}.d{--a:3}")).toBe(".d{--a:1}.x{--a:2}.d{--a:3}")
  })

  test("an unminified build has every rule in a query that always matches", async () => {
    const text = await bundle(keepCssRules(".d{--a:1}.x{color:red}.d{--c:3}")!, false)
    expect(text.replace(/\/\*.*?\*\/|\s/g, "")).toBe(".d{--a:1;}.x{color:red;}@mediaall,all{.d{--c:3;}}")
  })

  test("a stylesheet without the case is left as it is", () => {
    for (const css of [
      ".a{color:red}.b{color:red}",
      ".a{--a:1}.a{--b:2}",
      "@keyframes a{0%{--a:1}50%{--a:2}0%{--b:1}}",
      '.a{content:"}.a{"}/* .a{} */.b{background:url(a;{}.png)}',
      ".a{--x:{a:b};--y:1}.b{color:red}",
      "@container (width < 80rem){.a{color:red}}",
      "@media (width <= 80rem) and (min-height: 2px){.a > .b{color:red}}",
    ])
      expect(keepCssRules(css)).toBeUndefined()
  })

  test("line numbers do not move", () => {
    const css = ".d {\n  --a: 1;\n}\n.x {\n  top: 0;\n}\n/* note */\n.d {\n  --c: 3;\n}\n.y {\n}\n"
    const lines = (text: string) => text.split("\n").length
    const at = (text: string, part: string) => lines(text.slice(0, text.indexOf(part)))
    const out = keepCssRules(css)!
    for (const part of ["--a", "top", "--c", ".y"]) expect(at(out, part)).toBe(at(css, part))
  })
})

describe("a strict media range does not match at its bound", () => {
  const media = async (query: string) => /@media (.*?)\{/.exec(await kept(`@media ${query}{.a{color:red}}`))![1]!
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
  for (const [query, out] of RANGES) test(query, async () => expect(await media(query)).toBe(out))
})

test("the step covers a file no plugin loads, an @import and the CSS a plugin returns for a style block or a Sass file", async () => {
  const css = (name: string) => `.d{--${name}1:1}.x{color:red}.d{--${name}2:1}`
  const loads: Bun.BunPlugin = {
    name: "loads",
    setup(build) {
      build.onResolve({ filter: /^style:/ }, ({ path }) => ({ path: path.slice(6), namespace: "style" }))
      build.onLoad({ filter: /.*/, namespace: "style" }, ({ path }) => ({ contents: css(path[0]!), loader: "css" }))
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
    const plugins = withChain([cssRulesStep], [loads], { target: "client", dev: false, rootDir })
    const result = await Bun.build({ entrypoints: [entry], plugins, minify: true })
    const text = await result.outputs[0]!.text()
    for (const name of ["i", "v", "s", "c", "f"]) expect(text).toContain(css(name))
  } finally {
    await rm(rootDir, { recursive: true, force: true })
  }
})

describe("Bun on its own needs keepCssRules before 1.5.0 (oven-sh/bun#47025)", () => {
  const fixed = atLeast(Bun.version, "1.5.0")
  for (const [name, css] of LOST)
    test(`${name}: ${fixed ? "every declaration is built" : "a rule is dropped"}`, async () => {
      const built = new Set(declarations(await bundle(css)))
      const written = new Set(declarations(css))
      if (fixed) expect(built).toEqual(written)
      else expect(built.size).toBeLessThan(written.size)
    })
  test(`width < 1280px ${fixed ? "does not match" : "matches"} at 1280px`, async () => {
    expect(await bundle("@media (width < 1280px){.a{color:red}}")).toStartWith(
      `@media (max-width:${fixed ? "1279.98px" : "1280px"})`,
    )
  })
})
