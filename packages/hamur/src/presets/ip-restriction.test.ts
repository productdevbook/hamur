import { afterAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/admin.ts": `export default () => "<h1>admin rendered</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about rendered</h1>";`,
  "/admin/api": `export default () => ({ admin: true });`,
  "public/admin/secret.txt": "secret file",
  "public/open.txt": "open file",
}

const restricted = {
  "/admin/**": { ipRestriction: { deny: ["10.0.0.0/8"] } },
  "/admin": { prerender: true },
  "/about": { ipRestriction: { allow: ["198.51.100.0/24", "2001:db8::/32"] } },
}
const config = (preset: string, rules: Record<string, unknown> = restricted) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, server: { requestIP: { xForwardedFor: true } }, routeRules: ${JSON.stringify(rules)} }));`

const running: Array<{ app?: FakeApp; served?: ServedOutput }> = []
afterAll(async () => {
  for (const { app, served } of running) {
    await served?.stop()
    await app?.cleanup()
  }
})

const UNPARSED = diagnostic("HAMUR_W2027", 'ipRestriction: the client address "010.0.0.1" does not parse; refusing it')

function loggedMessages(output: string): string[] {
  return output.split("\n").flatMap((line) => {
    try {
      const record = JSON.parse(line) as { msg?: unknown }
      return typeof record.msg === "string" ? [record.msg] : []
    } catch {
      return []
    }
  })
}

for (const runtime of ["bun", "node"] as const) {
  describe(`the ipRestriction rule on the ${runtime} preset run by ${runtime}`, () => {
    const state: { app?: FakeApp; served?: ServedOutput } = {}
    running.push(state)
    let served: ServedOutput
    const from = (path: string, forwarded: string) =>
      fetch(`${served.origin}${path}`, { headers: { "x-forwarded-for": forwarded, accept: "text/html" } })

    test("builds and prerenders the page under the rule", async () => {
      state.app = await createApp(files, config(runtime))
      await build(await createContext({ rootDir: state.app.root }))
      expect(await Bun.file(join(state.app.root, ".output/public/admin/index.html")).text()).toContain("admin rendered")
      served = state.served = await serveOutput(state.app.root, runtime)
    })

    test("a denied address gets 403 for the prerendered page, a public file and a route, in any spelling", async () => {
      for (const forwarded of ["10.1.2.3", "::ffff:10.1.2.3", "::ffff:a01:203"]) {
        for (const path of [
          "/admin",
          "/admin/",
          "/admin/index.html",
          "/admin/_payload.json",
          "/admin/_search/lang~3Den/_payload.json",
          "/admin/secret.txt",
          "/admin/api",
        ]) {
          const answer = await from(path, forwarded)
          expect([forwarded, path, answer.status]).toEqual([forwarded, path, 403])
          expect(await answer.text()).not.toMatch(/admin rendered|secret file|"admin":true/)
        }
      }
    })

    test("an address outside the deny list reaches the page, the file and the route", async () => {
      expect(await (await from("/admin", "11.0.0.1")).text()).toContain("admin rendered")
      expect(await (await from("/admin/secret.txt", "11.0.0.1")).text()).toBe("secret file")
      expect(await (await from("/admin/api", "2001:db8::1")).json()).toEqual({ admin: true })
    })

    test("an allow list passes only its ranges; paths outside every rule are left alone", async () => {
      expect((await from("/about", "198.51.100.7")).status).toBe(200)
      expect((await from("/about", "2001:db8::5")).status).toBe(200)
      expect((await from("/about", "203.0.113.1")).status).toBe(403)
      expect((await from("/open.txt", "10.1.2.3")).status).toBe(200)
      expect((await from("/", "10.1.2.3")).status).toBe(200)
    })

    test("an address that does not parse is refused by the deny-only rule, with one warn in the log", async () => {
      for (const forwarded of ["010.0.0.1", "fe80::1%eth0", "010.0.0.1"])
        expect([forwarded, (await from("/admin/api", forwarded)).status]).toEqual([forwarded, 403])
      const warned = () => loggedMessages(served.output()).filter((msg) => msg.startsWith("HAMUR_W2027 ipRestriction"))
      for (const deadline = performance.now() + 10_000; !warned().length && performance.now() < deadline;)
        await Bun.sleep(25)
      expect(warned()).toEqual([UNPARSED])
    })
  })
}

describe("where the ipRestriction rule can run", () => {
  async function outcome(
    preset: string,
    rules: Record<string, unknown>,
    given: Record<string, string> = files,
  ): Promise<{ error?: string; warnings: string[]; infos: string[] }> {
    const app = await createApp(given, config(preset, rules))
    const warnings: string[] = []
    const infos: string[] = []
    const { warn, log } = console
    console.warn = (line: string) => void warnings.push(line)
    console.log = (line: string) => void infos.push(line)
    try {
      await build(await createContext({ rootDir: app.root }))
      return { warnings, infos }
    } catch (error) {
      return { error: (error as Error).message, warnings, infos }
    } finally {
      console.warn = warn
      console.log = log
      await app.cleanup()
    }
  }

  const rule = { ipRestriction: { allow: ["192.0.2.0/24"] } }
  const withoutPublic = Object.fromEntries(Object.entries(files).filter(([name]) => !name.startsWith("public/")))

  test("a static build fails, naming the rule", async () => {
    const { error } = await outcome("static", { "/admin/**": rule })
    expect(error).toContain('Route rule "/admin/**" ipRestriction needs a server; the static preset has none')
  })

  for (const platform of ["vercel", "netlify"]) {
    test(`a prerendered page and a public/ file under the rule build on ${platform}, named in an info line`, async () => {
      const page = await outcome(platform, { "/admin/**": rule, "/admin": { prerender: true } }, withoutPublic)
      expect(page.error).toBeUndefined()
      expect(page.infos.filter((line) => line.includes("ipRestriction"))).toEqual([
        expect.stringMatching(
          new RegExp(
            `^\\[hamur\\] Route rule "/admin/\\*\\*" ipRestriction guards .+, not the ${platform} platform: .*/admin/index\\.html`,
          ),
        ),
      ])
      const file = await outcome(platform, { "/admin/**": rule })
      expect(file.error).toBeUndefined()
      expect(file.warnings.filter((line) => line.includes("ipRestriction"))).toEqual([])
      expect(file.infos.filter((line) => line.includes("ipRestriction"))).toEqual([
        `[hamur] Route rule "/admin/**" ipRestriction guards 1 public file; the server answers it after the rule, not the ${platform} platform: /admin/secret.txt`,
      ])
    })
  }

  test("a prerendered page under the rule builds on cloudflare without a warning", async () => {
    const { error, warnings } = await outcome("cloudflare", { "/admin/**": rule, "/admin": { prerender: true } })
    expect([error, warnings.filter((line) => line.includes("ipRestriction"))]).toEqual([undefined, []])
  })

  test("a bun build with a prerendered page under the rule is quiet", async () => {
    const { error, warnings } = await outcome("bun", { "/admin/**": rule, "/admin": { prerender: true } })
    expect([error, warnings.filter((line) => line.includes("ipRestriction"))]).toEqual([undefined, []])
  })

  test("a bad range fails the config", async () => {
    const { error } = await outcome("bun", { "/admin/**": { ipRestriction: { deny: ["10.0.0.0/33"] } } }, withoutPublic)
    expect(error).toContain('routeRules["/admin/**"].ipRestriction: "10.0.0.0/33" is not an IP range')
  })
})
