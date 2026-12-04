import { expect, spyOn, test } from "bun:test"
import type { HamurContext } from "hamur/kit"
import { diagnostic } from "hamur/kit"
import { resolveOptions } from "../options.ts"
import { localizeRoutes, rememberRouteTable } from "./routes.ts"
import { noPrefixPrerenderWarning, setupPrerender } from "./prerender.ts"

const options = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, "ar"],
  defaultLocale: "en",
  pages: { about: { fr: "/a-propos", ar: "/hawl" } },
})

const record = (name: string, path: string) => ({ name, path, file: `${name}.ts`, children: [] }) as never

function seed(paths: string[], strategy: "prefix" | "prefix_except_default" = "prefix_except_default"): string[] {
  const resolved = { ...options, strategy }
  const { table } = localizeRoutes(
    [record("index", "/"), record("about", "/about"), record("posts-id", "/posts/:id")],
    resolved,
  )
  let callback: (set: Set<string>) => void = () => {}
  const hamur = {
    hooks: { hook: (_name: string, fn: typeof callback) => void (callback = fn) },
  } as unknown as HamurContext
  rememberRouteTable(hamur, table)
  setupPrerender(resolved, hamur)
  const set = new Set(paths)
  callback(set)
  return [...set]
}

test("a seeded page is added in every other locale with its localized path", () => {
  expect(seed(["/about", "/posts/1"])).toEqual([
    "/about",
    "/posts/1",
    "/fr/a-propos",
    "/ar/hawl",
    "/fr/posts/1",
    "/ar/posts/1",
  ])
})

test("a French seed adds the default and the other locales", () => {
  expect(seed(["/fr/a-propos"]).sort()).toEqual(["/about", "/ar/hawl", "/fr/a-propos"])
})

test("paths no page matches stay alone", () => {
  expect(seed(["/feed.xml", "/nope"])).toEqual(["/feed.xml", "/nope"])
})

test("under prefix the root matches no page and gets no copy", () => {
  expect(seed(["/", "/en/about"], "prefix")).toEqual(["/", "/en/about", "/fr/a-propos", "/ar/hawl"])
})

const noPrefix = (preset: string) => {
  const resolved = resolveOptions({ locales: ["en", "fr"], defaultLocale: "en", strategy: "no_prefix" })
  const { table } = localizeRoutes([record("index", "/"), record("about", "/about")], resolved)
  let callback: (set: Set<string>) => void = () => {}
  const ignore: Array<string | RegExp | ((path: string) => boolean)> = []
  const hamur = {
    options: { preset, prerender: { ignore } },
    hooks: { hook: (_name: string, fn: typeof callback) => void (callback = fn) },
  } as unknown as HamurContext
  rememberRouteTable(hamur, table)
  return { resolved, hamur, ignore, seed: (set: Set<string>) => callback(set) }
}

test("under no_prefix a server preset prerenders no page, and other paths stay", () => {
  const { resolved, hamur, ignore } = noPrefix("bun")
  setupPrerender(resolved, hamur)
  const skipped = ignore[0] as (path: string) => boolean
  expect([skipped("/"), skipped("/about"), skipped("/feed.xml")]).toEqual([true, true, false])
})

test("under no_prefix a static preset keeps its seeds and the build warns once", () => {
  const { resolved, hamur, ignore, seed: callback } = noPrefix("static")
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    setupPrerender(resolved, hamur)
    expect(ignore).toEqual([])
    const set = new Set(["/", "/about"])
    callback(set)
    callback(set)
    expect([...set]).toEqual(["/", "/about"])
    const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("no_prefix"))
    expect(lines).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W5834",
          "i18n: no_prefix prerenders only the default locale (en); other locales render at request time",
        ),
    ])
    expect(noPrefixPrerenderWarning("en")).toBe(
      "[hamur] i18n: no_prefix prerenders only the default locale (en); other locales render at request time",
    )
  } finally {
    warn.mockRestore()
  }
})
