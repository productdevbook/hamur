import { expect, test } from "bun:test"
import type { HamurContext } from "hamur/kit"
import { atprotoModule, keepAtprotoMetadata } from "./oauth.ts"

type Routes = HamurContext["serverRoutes"]

const METADATA = "/_hamur/auth/atproto/client-metadata.json"
const record = (path: string, file: string, exported: string, helper?: string): Routes[number] => ({
  name: exported,
  path,
  file,
  method: "GET",
  fn: {
    id: exported,
    name: exported,
    file,
    export: exported,
    raw: true,
    ...(helper ? { handlerImport: { from: "@hamur/auth/server", name: helper } } : {}),
  },
})
const door = record(METADATA, "/auth/door.ts", "atprotoClientMetadata")

test("the client metadata route is dropped when no route is an oauthAtproto call, and kept when one is, with a parameter or not", () => {
  const without: Routes = [
    record("/auth/github", "/app/server/index.ts", "github", "oauthGitHub"),
    door,
    record("/other", "/app/server/index.ts", "other"),
  ]
  keepAtprotoMetadata(without)
  expect(without.map(({ path }) => path)).toEqual(["/auth/github", "/other"])
  for (const path of ["/auth/bluesky", "/auth/:provider"]) {
    const used: Routes = [record(path, "/app/server/index.ts", "bluesky", "oauthAtproto"), door]
    keepAtprotoMetadata(used)
    expect(used.map(({ path }) => path)).toEqual([path, METADATA])
  }
})

const context = (preset: string, dev: boolean, serverRoutes: Routes) =>
  ({ options: { preset, dev }, serverRoutes }) as unknown as HamurContext

test("#hamur/auth/atproto bundles the DNS check on the node and bun presets and under hamur dev only, and lists the oauthAtproto routes without a parameter", () => {
  const routes: Routes = [
    record("/auth/bluesky", "/app/server/index.ts", "bluesky", "oauthAtproto"),
    record("/auth/:provider", "/app/server/index.ts", "any", "oauthAtproto"),
    door,
  ]
  const listed = `export const routes = [\n  { path: "/auth/bluesky", load: () => import("/app/server/index.ts").then((module) => module["bluesky"]) },\n];`
  for (const preset of ["bun", "node", "vercel", "netlify"]) {
    const text = atprotoModule(context(preset, false, routes))
    const newline = text.indexOf("\n")
    expect([
      preset,
      /^export \{ hostFetch \} from ".*\/server\/oauth\/atproto-dns\.ts";$/.test(text.slice(0, newline)),
      text.slice(newline + 1),
    ]).toEqual([preset, true, `${listed}\n`])
  }
  for (const preset of ["cloudflare", "static"])
    expect(atprotoModule(context(preset, false, routes))).toBe(`export const hostFetch = undefined;\n${listed}\n`)
  expect(atprotoModule(context("cloudflare", true, [])).startsWith("export { hostFetch } from ")).toBe(true)
  expect(atprotoModule(context("node", false, [door]))).toEqual(expect.stringContaining("export const routes = [];"))
})
