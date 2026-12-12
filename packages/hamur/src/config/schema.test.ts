import { expect, test } from "bun:test"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import { APP_CONFIG, sectionDefaults, sectionProblems } from "./schema.ts"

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
