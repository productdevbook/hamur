import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createContext } from "../../../packages/hamur/src/build/context.ts"
import { BUILT_IN } from "../../../packages/scripts/src/build/registry.ts"
import plausibleAnalytics from "../../../packages/scripts/src/registry/plausible-analytics.ts"
import { buildFixture, linkPackages, type Fixture } from "../../utils/app.ts"
import scriptsModule from "../../../packages/scripts/src/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("scripts-registry", { preset: "bun" })
}, 180_000)

afterAll(() => fixture.close())

async function clientOutput(root: string): Promise<string> {
  const dir = join(root, ".output/public")
  const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".js"))
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
}

test("a build that configures only Plausible holds no other vendor's host in the client output", async () => {
  const client = await clientOutput(fixture.root)
  expect(client).toContain("plausible.io")
  const others = BUILT_IN.filter((entry) => entry !== plausibleAnalytics)
    .flatMap((entry) => entry.hosts)
    .filter((host) => !plausibleAnalytics.hosts.includes(host))
  expect(others.length).toBeGreaterThan(20)
  expect(others.filter((host) => client.includes(host))).toEqual([])
})

test("the entry loads on every page: its warmup link is in the head, and its configured input reaches the page", async () => {
  const html = await fixture.html("/")
  expect(html).toContain("<h1>Registry</h1>")
  expect(html).toMatch(/<link[^>]* rel="preload"[^>]* href="https:\/\/plausible\.io\/js\/script\.js"/)
  expect(html).toContain("example.com")
})

async function load(config: { hooks?: unknown; scripts?: Record<string, unknown> }): Promise<string | undefined> {
  const { scripts: options, ...rest } = config
  const root = await mkdtemp(join(tmpdir(), "hamur-scripts-registry-"))
  try {
    await cp(join(import.meta.dir, "app"), join(root, "app"), { recursive: true })
    await Bun.write(
      join(root, "hamur.config.ts"),
      `import scripts from "@hamur/scripts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", use: [scripts()] }));\n`,
    )
    await linkPackages(root)
    await createContext({ rootDir: root, overrides: { ...rest, use: [scriptsModule(options)] } as never })
    return undefined
  } catch (error) {
    return (error as Error).message
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test("a config entry with an invalid input, an unknown name or a bad trigger fails the build with its message", async () => {
  expect(await load({ scripts: { registry: { googleAnalytics: { id: "UA-1" } } } })).toContain(
    'scripts.registry.googleAnalytics has an invalid input: id "UA-1" is not a GA4 measurement id (G-XXXXXXXXXX)',
  )
  expect(await load({ scripts: { registry: { plausibleAnalytics: {} } } })).toContain(
    "scripts.registry.plausibleAnalytics has an invalid input: domain is required",
  )
  expect(await load({ scripts: { registry: { googleAnalytics: [{ id: "G-1" }, { trigger: "later" }] } } })).toContain(
    'scripts.registry.googleAnalytics[1].trigger "later" is not "client", "server" or "manual"',
  )
  expect(await load({ scripts: { registry: { foo: {} } } })).toContain(
    'scripts.registry key "foo" is not a registry script; use one of googleAnalytics, googleTagManager, plausibleAnalytics,',
  )
}, 60_000)

test("scripts:registry gets the built-in entries; an entry it adds needs from, and a bad entry fails", async () => {
  let seen: string[] = []
  const hooks = {
    "scripts:registry": (entries: Record<string, unknown>) => {
      seen = Object.keys(entries)
      entries.custom = { ...plausibleAnalytics, name: "custom" }
    },
  }
  expect(await load({ hooks, scripts: { registry: { custom: { domain: "example.com" } } } })).toContain(
    "scripts.registry.custom names an entry added by scripts:registry without from",
  )
  expect(seen).toEqual(BUILT_IN.map((entry) => entry.name))
  expect(await load({ hooks, scripts: { registry: { custom: {} } } })).toContain(
    "scripts.registry.custom has an invalid input: domain is required",
  )
  const relative = {
    "scripts:registry": (entries: Record<string, unknown>) =>
      void (entries.custom = { ...plausibleAnalytics, name: "custom", from: "./custom.ts" }),
  }
  expect(await load({ hooks: relative, scripts: { registry: { custom: { domain: "example.com" } } } })).toContain(
    'scripts:registry: entries["custom"].from "./custom.ts" must be an absolute path or a package specifier',
  )
  expect(
    await load({ hooks: { "scripts:registry": (entries: Record<string, unknown>) => void (entries.bad = {}) } }),
  ).toContain('scripts:registry: entries["bad"] must be a registry entry')
}, 60_000)

const CUSTOM_ENTRY = `const custom = {
  name: "customWidget",
  schema: { "~standard": { version: 1, vendor: "test", validate: (value) => (typeof value?.id === "string" ? { value } : { issues: [{ message: "id is required", path: ["id"] }] }) } },
  script: ({ id }) => ({ src: \`https://widget.custom.example/\${id}.js\`, crossorigin: false }),
  use: () => undefined,
  trigger: "client",
  hosts: ["widget.custom.example"],
};
export default custom;
`

test("an entry scripts:registry adds with from loads from scripts.registry like a built-in one", async () => {
  const app = await buildFixture("scripts-registry", {
    preset: "bun",
    prepare: async (root) => {
      const from = join(root, "custom-entry.js")
      await Bun.write(from, CUSTOM_ENTRY)
      await Bun.write(
        join(root, "hamur.config.ts"),
        `import custom from ${JSON.stringify(from)};
import scripts from "@hamur/scripts";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "react",
  use: [scripts({ registry: { customWidget: { id: "w1" } } })],
  hooks: { "scripts:registry": (entries) => { entries.customWidget = { ...custom, from: ${JSON.stringify(from)} }; } },
}));
`,
      )
    },
  })
  try {
    expect(await app.html("/")).toMatch(
      /<link[^>]* rel="preload"[^>]* href="https:\/\/widget\.custom\.example\/w1\.js"/,
    )
    expect(await clientOutput(app.root)).toContain("widget.custom.example")
  } finally {
    await app.close()
  }
}, 180_000)

test("a build with a proxy-capable registry entry does not throw: the door is registered in setup and the route answers", async () => {
  const known = await fixture.fetch("/_hamur/scripts/p/foo/api/event")
  expect([known.status, await known.text()]).toEqual([404, 'scripts: no collection proxy for "foo"'])
  const app = await buildFixture("scripts-registry", { preset: "static" })
  try {
    expect((await app.fetch("/")).status).toBe(200)
  } finally {
    await app.close()
  }
}, 180_000)
