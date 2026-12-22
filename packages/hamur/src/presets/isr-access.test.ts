import { afterEach, beforeEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { reportGuardedIsr } from "./isr-access.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))
const basicAuth = { username: "admin", password: "a-literal-password" }
const log = console.log
let lines: string[]

beforeEach(() => {
  lines = []
  console.log = (line: string) => void lines.push(line)
})
afterEach(() => void (console.log = log))

const said = () => lines.filter((line) => line.includes("guards isr paths"))
const report = (routeRules: Record<string, unknown>, caseSensitive = true) => {
  lines = []
  reportGuardedIsr({ routeRules, options: { app: { caseSensitive } } } as unknown as HamurContext, "vercel")
  return said()
}

test("one line per access rule names the isr patterns it guards, at most five", () => {
  const rest = "guards isr paths; the server answers them after the rule and the vercel platform keeps no copy:"
  expect(report({ "/**": { isr: 60 }, "/admin/**": { basicAuth } })).toEqual([
    `[hamur] Route rule "/admin/**" basicAuth ${rest} /admin/**`,
  ])
  const pages = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`/admin/p${i}`, { isr: 60 }]))
  expect(report({ "/admin/**": { basicAuth }, ...pages })).toEqual([
    `[hamur] Route rule "/admin/**" basicAuth ${rest} /admin/p0, /admin/p1, /admin/p2, /admin/p3, /admin/p4 and 3 more`,
  ])
  expect(report({ "/blog/**": { isr: 60 }, "/admin/**": { basicAuth } })).toEqual([])
  expect(report({ "/**": { isr: 60 }, "/admin/**": { basicAuth, isr: false } })).toEqual([])
  expect(report({ "/team": { isr: true }, "/team/*": { basicAuth } })).toEqual([])
  expect(
    report({
      "/admin/**": { basicAuth },
      "/admin/open": { basicAuth: false, isr: 60 },
      "/start": { isr: 60, rewrite: "/admin" },
    }),
  ).toEqual([`[hamur] Route rule "/admin/**" basicAuth ${rest} /admin/open, /start`])
  const cased = { "/Admin/**": { basicAuth }, "/admin/x": { isr: 60 } }
  expect(report(cased)).toEqual([])
  expect(report(cased, false)).toEqual([`[hamur] Route rule "/Admin/**" basicAuth ${rest} /admin/x`])
})

test("a netlify build says it and a bun build does not", async () => {
  for (const preset of ["netlify", "bun"]) {
    lines = []
    const app = await createApp(
      { "app/pages/admin.ts": `export default () => "<h1>admin</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: ${JSON.stringify({ "/admin": { isr: 60, basicAuth } })} }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      await app.cleanup()
    }
    expect([preset, said()]).toEqual([
      preset,
      preset === "bun"
        ? []
        : [
            '[hamur] Route rule "/admin" basicAuth guards isr paths; the server answers them after the rule and the netlify platform keeps no copy: /admin',
          ],
    ])
  }
}, 60_000)
