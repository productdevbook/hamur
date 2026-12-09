import { expect, test } from "bun:test"
import { loadModules, type LazyRoute, type PageModule } from "../app/routes.ts"
import { chainSsr } from "./ssr-mode.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

const page = (name: string, meta?: Record<string, unknown>): LazyRoute => ({
  name,
  path: `/${name}`,
  file: `/root/app/pages/${name}.ts`,
  component: async () => ({ default: name, ...(meta ? { meta: meta as PageModule["meta"] } : {}) }),
  children: [],
})
const input = { params: { id: "a" }, query: {} }
const modes = async (base: boolean | "data-only", ...metas: Array<Record<string, unknown> | undefined>) =>
  chainSsr(base, await loadModules(metas.map((meta, index) => page(`p${index}`, meta))), input)

test("the strictest of the base and the pages wins, and at is the first data-only page", async () => {
  expect(await modes(true)).toEqual({ mode: true, warnings: [] })
  expect(await modes(true, undefined, { ssr: "data-only" }, undefined)).toEqual({
    mode: "data-only",
    at: 1,
    warnings: [],
  })
  expect(await modes(true, { ssr: "data-only" }, { ssr: false })).toEqual({ mode: false, warnings: [] })
  expect(await modes("data-only", undefined, undefined)).toEqual({ mode: "data-only", at: 0, warnings: [] })
  expect(await modes("data-only")).toEqual({ mode: "data-only", warnings: [] })
  expect(await modes(false, { ssr: true })).toEqual({ mode: false, warnings: [] })
  expect(await modes(true, undefined, undefined, { ssr: false })).toEqual({ mode: false, warnings: [] })
})

test("a child less restrictive than a parent is raised to the parent's value with one line naming both pages", async () => {
  expect(await modes(true, { ssr: "data-only" }, { ssr: true })).toEqual({
    mode: "data-only",
    at: 0,
    warnings: ['meta.ssr of app/pages/p1.ts is true under "data-only" in app/pages/p0.ts; it renders as "data-only"'],
  })
  expect(await modes(true, { ssr: false }, undefined, { ssr: "data-only" })).toEqual({
    mode: false,
    warnings: ['meta.ssr of app/pages/p2.ts is "data-only" under false in app/pages/p0.ts; it renders as false'],
  })
  expect((await modes(true, { ssr: "data-only" }, { ssr: "data-only" }, { ssr: true })).warnings).toEqual([
    'meta.ssr of app/pages/p2.ts is true under "data-only" in app/pages/p0.ts; it renders as "data-only"',
  ])
})

test("the function form runs per call with the params and query, and may answer differently", async () => {
  const seen: unknown[] = []
  const ssr = (ctx: { query: Record<string, unknown> }) => {
    seen.push(ctx)
    return ctx.query.raw === "1" ? "data-only" : true
  }
  const modules = await loadModules([page("doc", { ssr })])
  expect(chainSsr(true, modules, { params: { id: "a" }, query: { raw: "1" } })).toEqual({
    mode: "data-only",
    at: 0,
    warnings: [],
  })
  expect(chainSsr(true, modules, { params: { id: "a" }, query: {} })).toEqual({ mode: true, warnings: [] })
  expect(seen).toEqual([
    { params: { id: "a" }, query: { raw: "1" } },
    { params: { id: "a" }, query: {} },
  ])
})

test("a value or an answer that is not a mode is a TypeError naming the page; a promise answer is not left unhandled", async () => {
  await expect(modes(true, { ssr: "yes" })).rejects.toThrow(
    new DiagnosticError(
      "HAMUR_E2118",
      'meta.ssr of app/pages/p0.ts must be true, false, "data-only" or a function (got "yes")',
    ),
  )
  await expect(modes(true, { ssr: () => 1 })).rejects.toThrow(
    new DiagnosticError(
      "HAMUR_E2118",
      'meta.ssr of app/pages/p0.ts must return true, false or "data-only" (got number)',
    ),
  )
  await expect(modes(true, { ssr: async () => Promise.reject(new Error("late")) })).rejects.toThrow(
    new DiagnosticError(
      "HAMUR_E2118",
      'meta.ssr of app/pages/p0.ts must return true, false or "data-only" (got a Promise)',
    ),
  )
  await expect(modes(true, { ssr: () => null })).rejects.toThrow("(got null)")
  const thrown = new Error("from ssr")
  await expect(
    modes(true, {
      ssr: () => {
        throw thrown
      },
    }),
  ).rejects.toBe(thrown)
})
