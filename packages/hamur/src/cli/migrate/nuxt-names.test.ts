import { expect, test } from "bun:test"
import { applyEdits } from "../../build/source-scan.ts"
import { sourceFile } from "./engine.ts"
import { middlewareCookies, providedNames, redirectStatus } from "./nuxt-names.ts"
import type { FixResult } from "./types.ts"

function apply(fix: (file: ReturnType<typeof sourceFile>) => FixResult, path: string, source: string): string {
  return applyEdits(source, fix(sourceFile(path, source)).edits)
}

test("redirectStatus: statusCode of a redirect in routeRules of the config becomes status, and no other", () => {
  const source = [
    "export default defineNuxtConfig({",
    '  routeRules: { "/a": { redirect: { to: "/b", statusCode: 301 } }, "/c": { redirect: "/d" } },',
    "  other: { redirect: { statusCode: 301 } },",
    "})",
  ].join("\n")
  expect(apply(redirectStatus, "nuxt.config.ts", source)).toBe(source.replace("statusCode", "status"))
  expect(apply(redirectStatus, "server/a.ts", source)).toBe(source)
})

test("providedNames: a $ name keeps its local name where it is destructured and loses the $ where it is read", () => {
  expect(
    apply(
      providedNames,
      "app/composables/a.ts",
      "const { $hi, $fetch, $by: by, hooks } = useNuxtApp();\nconst app = useNuxtApp();\napp.$hi(); app.$router; useNuxtApp().$hi(); other.$hi();\n",
    ),
  ).toBe(
    "const { hi: $hi, $fetch, by: by, hooks } = useNuxtApp();\nconst app = useNuxtApp();\napp.hi(); app.$router; useNuxtApp().hi(); other.$hi();\n",
  )
})

test("middlewareCookies: a cookie takes the app of the third argument and is read with get and written with set", () => {
  const cases: Array<[string, string]> = [
    [
      'defineNuxtRouteMiddleware(() => { if (!useCookie("t").value) return navigateTo("/login") })',
      'defineNuxtRouteMiddleware((_to, _from, { app }) => { if (!useCookie("t", { app }).get()) return navigateTo("/login") })',
    ],
    [
      'defineNuxtRouteMiddleware(async (to: Route, from) => {\n  const seen = useCookie<number>("n", { maxAge: 9 });\n  seen.value = (seen.value ?? 0) + 1;\n})',
      'defineNuxtRouteMiddleware((to: Route, from, { app }) => {\n  const seen = useCookie<number>("n", { app, maxAge: 9 });\n  seen.set((seen.get() ?? 0) + 1);\n})',
    ],
    [
      'defineNuxtRouteMiddleware(to => { const app = 1; return useCookie("t").value === app })',
      'defineNuxtRouteMiddleware((to, _from, { app: appContext }) => { const app = 1; return useCookie("t", { app: appContext }).get() === app })',
    ],
  ]
  for (const [source, out] of cases)
    expect(apply(middlewareCookies, "app/middleware/a.ts", source)).toBe(
      out.replace("Middleware((to: Route", "Middleware(async (to: Route"),
    )
})

test("middlewareCookies: a cookie it cannot follow is left with a reason, and a file outside middleware is untouched", () => {
  const source = 'defineNuxtRouteMiddleware(() => { const t = useCookie("t"); check(t) })'
  const result = middlewareCookies(sourceFile("middleware/a.ts", source))
  expect(result.edits).toEqual([])
  expect(result.left.map(({ at }) => at)).toEqual([source.indexOf("useCookie")])
  expect(middlewareCookies(sourceFile("app/pages/a.ts", source))).toEqual({ edits: [], left: [] })
})

test("middlewareCookies: uses are read inside the block of the declaration only, and a name declared again leaves the call", () => {
  const outer = "function other(t: { value: number }) { return t.value }"
  const source = `defineNuxtRouteMiddleware(() => { const t = useCookie("t"); return t.value })\n${outer}`
  expect(apply(middlewareCookies, "middleware/a.ts", source)).toBe(
    `defineNuxtRouteMiddleware((_to, _from, { app }) => { const t = useCookie("t", { app }); return t.get() })\n${outer}`,
  )
  const shadowed = 'defineNuxtRouteMiddleware(() => { const t = useCookie("t"); return list.map((t) => t.value) })'
  expect(middlewareCookies(sourceFile("middleware/a.ts", shadowed)).edits).toEqual([])
})
