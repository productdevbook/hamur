import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { build } from "../../../../hamur/src/build/build.ts"
import { createContext } from "../../../../hamur/src/build/context.ts"
import {
  createApp,
  linkPackages,
  serveOutput,
  type ServedOutput,
  type FakeApp,
} from "../../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(5)).toString("base64url")
const UNRESOLVED = "AT Protocol handle could not be resolved"

const FILES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "home";`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nexport { bluesky } from "./atproto.ts";\nexport default defineServer({});\n`,
  "server/atproto.ts": `import { oauthAtproto } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
export const bluesky = defineHandler({ route: "/auth/bluesky", method: "GET", raw: true, handler: oauthAtproto({ clientMetadata: { client_name: "Built app" }, onSuccess: () => new Response("signed in") }) });
`,
  // Every lookup of node:dns/promises answers 127.0.0.1, as a resolver pointed at a private address would.
  "dns-stub.mjs": `import promises from "node:dns/promises";
import { syncBuiltinESMExports } from "node:module";
promises.lookup = async () => [{ address: "127.0.0.1", family: 4 }];
syncBuiltinESMExports();
`,
}

async function builtApp(preset: string): Promise<FakeApp> {
  const app = await createApp(
    FILES,
    `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [auth()] }));`,
  )
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

async function outputText(root: string): Promise<string> {
  const dir = join(root, ".output")
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(
    (entry) => entry.isFile() && /\.(?:m?js|cjs)$/.test(entry.name),
  )
  return (await Promise.all(files.map((entry) => readFile(join(entry.parentPath, entry.name), "utf8")))).join("\n")
}

describe("oauthAtproto in a built node server", () => {
  let app: FakeApp
  let server: ServedOutput
  beforeAll(async () => {
    app = await builtApp("node")
    server = await serveOutput(app.root, "node", {
      HAMUR_KEY: KEY,
      HAMUR_LOG_LEVEL: "debug",
      NODE_OPTIONS: `--import=${pathToFileURL(join(app.root, "dns-stub.mjs")).href}`,
    })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  test("the module serves the client metadata for the app's oauthAtproto route", async () => {
    const response = await fetch(`${server.origin}/_hamur/auth/atproto/client-metadata.json`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      client_id: `${server.origin}/_hamur/auth/atproto/client-metadata.json`,
      client_name: "Built app",
      client_uri: server.origin,
      redirect_uris: [`${server.origin}/auth/bluesky`],
      scope: "atproto",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      application_type: "web",
      token_endpoint_auth_method: "none",
      dpop_bound_access_tokens: true,
    })
  })

  test("on the node preset a handle resolving to 127.0.0.1 is refused with 400 before any fetch, the reason logged at debug", async () => {
    const response = await fetch(`${server.origin}/auth/bluesky?handle=alice.bsky.social`, { redirect: "manual" })
    expect([response.status, ((await response.json()) as { message: string }).message]).toEqual([400, UNRESOLVED])
    const reasons = () =>
      server
        .output()
        .split("\n")
        .flatMap((line) => {
          try {
            return [JSON.parse(line) as { msg?: unknown; reason?: unknown }]
          } catch {
            return []
          }
        })
        .filter((entry) => entry.msg === UNRESOLVED)
        .map((entry) => entry.reason)
    const expected =
      "https://alice.bsky.social/.well-known/atproto-did: resolves to 127.0.0.1, a private, loopback or link-local address"

    const deadline = performance.now() + 2_000
    while (!reasons().includes(expected) && performance.now() < deadline) await Bun.sleep(25)
    expect(reasons()).toContain(expected)
  })

  test("the node bundle holds the DNS check", async () => {
    expect(await outputText(app.root)).toContain("node:dns")
  })
})

describe("oauthAtproto in a cloudflare build", () => {
  let app: FakeApp
  beforeAll(async () => {
    app = await builtApp("cloudflare")
  }, TIMEOUT)
  afterAll(() => app?.cleanup())

  test("the worker bundle has no node:dns: the handle and URL rules are the guard there", async () => {
    const text = await outputText(app.root)
    expect(text).toContain("AT Protocol handle could not be resolved")
    expect(text).not.toContain("node:dns")
  })
})
