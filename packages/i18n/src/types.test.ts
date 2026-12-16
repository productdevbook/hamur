import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import type { ProvidesOf } from "hamur/app"
import i18n, { type I18nRuntime } from "./index.ts"
import type plugin from "./runtime/plugin.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("the options of i18n are typed by its call", () => {
  const config = defineConfig(() => ({ use: [i18n({ locales: ["en"], defaultLocale: "en" })] }))
  i18n({ locales: ["en"], defaultLocale: "en", strategy: "no_prefix" })
  i18n({ locales: ["en"], defaultLocale: "en", strategy: "prefix_and_default" })
  // @ts-expect-error an unknown strategy
  i18n({ locales: ["en"], defaultLocale: "en", strategy: "by_domain" })
  // @ts-expect-error the default locale is a string
  i18n({ defaultLocale: 1 })
  expect(config).toBeDefined()
})

test("the app plugin provides i18n as an I18nRuntime, which typegen puts on useApp()", () => {
  const typed: Equal<ProvidesOf<typeof plugin>, { i18n: I18nRuntime }> = true
  expect(typed).toBe(true)
})
