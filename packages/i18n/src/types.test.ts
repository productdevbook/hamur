import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import type { ProvidesOf } from "hamur/app"
import type { I18nRuntime } from "./index.ts"
import type plugin from "./runtime/plugin.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("i18n is a typed config key", () => {
  const config = defineConfig({ i18n: { locales: ["en"], defaultLocale: "en" } })
  defineConfig({ i18n: { locales: ["en"], defaultLocale: "en", strategy: "no_prefix" } })
  defineConfig({ i18n: { locales: ["en"], defaultLocale: "en", strategy: "prefix_and_default" } })
  // @ts-expect-error an unknown strategy
  defineConfig({ i18n: { locales: ["en"], defaultLocale: "en", strategy: "by_domain" } })
  expect(config.i18n?.defaultLocale).toBe("en")
})

test("the app plugin provides i18n as an I18nRuntime, which typegen puts on useApp()", () => {
  const typed: Equal<ProvidesOf<typeof plugin>, { i18n: I18nRuntime }> = true
  expect(typed).toBe(true)
})
