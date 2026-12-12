import { expect, test } from "bun:test"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import { APP_CONFIG, BUILD_CONFIG, sectionDefaults, sectionProblems } from "./schema.ts"

test("each call gets its own copy of the defaults", () => {
  const first = sectionDefaults(APP_CONFIG)
  const second = sectionDefaults(APP_CONFIG)
  first.linkProtocols!.push("ftp")
  first.head!.meta![0]!.charset = "latin1"
  expect(second.linkProtocols).toEqual(["http", "https", "mailto", "tel", "sms"])
  expect(second.head!.meta![0]).toEqual({ charset: "utf-8" })
  expect(second.htmlLimitedBots).toBe(HTML_LIMITED_BOTS)
})

test("a key with no default is left out of the defaults", () => {
  const defaults = sectionDefaults(APP_CONFIG)
  for (const name of ["origin", "spaLoadingTemplate", "crossOrigin", "manifest"]) expect(name in defaults).toBe(false)
})

test("only the keys that are set are checked, by their full path", () => {
  const problems: string[] = []
  sectionProblems("app", APP_CONFIG, { trailingSlash: "both", scripts: undefined }, {}, problems)
  expect(problems).toEqual(['app.trailingSlash must be "ignore", "redirect", "always" or "strict" (got "both")'])
})

test("hamur dev takes a key's dev default where it has one", () => {
  expect(sectionDefaults(BUILD_CONFIG)).toMatchObject({ minify: true, sourcemap: {}, clientBundle: "split" })
  expect(sectionDefaults(BUILD_CONFIG, true)).toMatchObject({
    minify: false,
    sourcemap: "linked",
    clientBundle: "split",
  })
  expect(sectionDefaults(APP_CONFIG, true)).toEqual(sectionDefaults(APP_CONFIG))
})

test("a build key with no default is left out of the defaults", () => {
  const defaults = sectionDefaults(BUILD_CONFIG)
  for (const name of ["bytecode", "sri"]) expect(name in defaults).toBe(false)
})

test("the build checks name the key's full path", () => {
  const problems: string[] = []
  sectionProblems(
    "build",
    BUILD_CONFIG,
    { minify: "yes", sourcemap: { server: "none", serverSources: true }, sri: "md5" },
    {},
    problems,
  )
  expect(problems).toEqual([
    'build.minify must be a boolean (got "yes")',
    'build.sourcemap.serverSources is true but build.sourcemap.server is "none"',
    'build.sri must be "sha256", "sha384", "sha512" or false (got "md5")',
  ])
})
