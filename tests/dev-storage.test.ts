import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop()
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const files = {
  "app/pages/index.ts": `export default () => "home";`,
  "/api/cache": `import { useStorage } from "hamur/server";
export default async () => {
  await useStorage("cache").setItem("k", "v");
  return { value: await useStorage("cache").getItem("k") };
};`,
  "/api/data/:value": `import { useStorage } from "hamur/server";
export default async ({ params }) => {
  if (params.value !== "read") await useStorage("data").setItem("saved", params.value);
  return { saved: (await useStorage("data").getItem("saved")) ?? null };
};`,
}

const counted = () => {
  let connections = 0
  const server = Bun.listen({
    hostname: "127.0.0.1",
    port: 0,
    socket: { open: () => void connections++, data() {}, close() {} },
  })
  return { port: server.port, connections: () => connections, stop: () => server.stop(true) }
}

async function startDev(root: string): Promise<{ origin: string; stop: () => Promise<void> }> {
  const child = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let log = ""
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  }
  const stop = async () => {
    await stopProcess(child)
  }
  stops.push(stop)
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const origin = log.match(/Local: (\S+?)\/?\n/)?.[1]
    if (origin) return { origin, stop }
    await Bun.sleep(50)
  }
  throw new Error(`the dev server did not start:\n${log}`)
}

const json = async (url: string) => (await fetch(url)).json()

test("hamur dev takes devStorage over storage, writes files and opens no socket", async () => {
  const redis = counted()
  stops.push(async () => redis.stop())
  const app = await createApp(
    files,
    `import { cloudflareKV, fs, memory, redis } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", storage: { cache: redis({ url: "redis://127.0.0.1:${redis.port}" }) }, devStorage: { cache: fs({ base: ".data/dev-cache" }) } }));`,
  )
  apps.push(app)
  const dev = await startDev(app.root)
  expect(await json(`${dev.origin}/api/cache`)).toEqual({ value: "v" })
  const written = await readdir(join(app.root, ".data/dev-cache"), { recursive: true })
  expect(written.some((file) => file.endsWith(".data"))).toBe(true)
  await Bun.sleep(200)
  expect(redis.connections()).toBe(0)
}, 90_000)

test("a config function's dev storage applies first and devStorage on top of it", async () => {
  const app = await createApp(
    files,
    `import { cloudflareKV, fs, memory, redis } from "hamur/storage";\nimport { defineConfig } from "hamur";\nexport default defineConfig(({ dev }) => ({ framework: "fake", storage: { cache: dev ? fs({ base: ".data/from-block" }) : memory() }, devStorage: { cache: fs({ base: ".data/from-dev-storage" }) } }));`,
  )
  apps.push(app)
  const dev = await startDev(app.root)
  expect(await json(`${dev.origin}/api/cache`)).toEqual({ value: "v" })
  expect((await readdir(join(app.root, ".data"))).sort()).toEqual(["from-dev-storage"])
}, 90_000)

test("a write to the default data mount survives a hamur dev restart, under .data/kv", async () => {
  const app = await createApp(files)
  apps.push(app)
  const first = await startDev(app.root)
  expect(await json(`${first.origin}/api/data/alpha`)).toEqual({ saved: "alpha" })
  await first.stop()
  const second = await startDev(app.root)
  expect(await json(`${second.origin}/api/data/read`)).toEqual({ saved: "alpha" })
  expect((await readdir(join(app.root, ".data/kv"), { recursive: true })).some((file) => file.endsWith(".data"))).toBe(
    true,
  )
}, 90_000)

test("the build bundles the storage driver and the prerender uses devStorage", async () => {
  const redis = counted()
  stops.push(async () => redis.stop())
  const app = await createApp(
    files,
    `import { fs, redis } from "hamur/storage";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "node",
  storage: { cache: redis({ url: "redis://127.0.0.1:${redis.port}" }) },
  devStorage: { cache: fs({ base: new URL("./.data/prerender-cache", import.meta.url).pathname }) },
  prerender: { routes: ["/api/cache"] },
}));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const bundle = (await readdir(join(app.root, ".output/server"), { recursive: true })).filter((file) =>
    /\.m?js$/.test(file),
  )
  const text = (await Promise.all(bundle.map((file) => readFile(join(app.root, ".output/server", file), "utf8")))).join(
    "\n",
  )
  expect(text).toContain("HELLO")
  expect(redis.connections()).toBe(0)
  expect(
    (await readdir(join(app.root, ".data/prerender-cache"), { recursive: true })).some((file) =>
      file.endsWith(".data"),
    ),
  ).toBe(true)
}, 90_000)

for (const runtime of ["node", "bun"] as const) {
  test(`on the ${runtime} preset the default data mount is .data/kv beside .output, whatever the working directory`, async () => {
    const app = await createApp(
      files,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}" }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    const elsewhere = await mkdtemp(join(tmpdir(), "hamur-cwd-"))
    stops.push(() => rm(elsewhere, { recursive: true, force: true }))
    const served = await serveOutput(app.root, runtime, {}, elsewhere)
    stops.push(served.stop)
    expect(await json(`${served.origin}/api/data/beta`)).toEqual({ saved: "beta" })
    expect(
      (await readdir(join(app.root, ".data/kv"), { recursive: true })).some((file) => file.endsWith(".data")),
    ).toBe(true)
    expect(await readdir(elsewhere)).toEqual([])
  }, 90_000)
}

test("a cloudflare build prerenders through a devStorage fs mount that its bundle does not carry", async () => {
  const app = await createApp(
    files,
    `import { cloudflareKV, fs } from "hamur/storage";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "cloudflare",
  storage: { cache: cloudflareKV({ binding: "KV" }) },
  devStorage: { cache: fs({ base: new URL("./.data/cf-cache", import.meta.url).pathname }) },
  prerender: { routes: ["/api/cache"] },
}));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  expect(
    (await readdir(join(app.root, ".data/cf-cache"), { recursive: true })).some((file) => file.endsWith(".data")),
  ).toBe(true)
  const bundle = (await readdir(join(app.root, ".output/server"), { recursive: true })).filter((file) =>
    /\.m?js$/.test(file),
  )
  const text = (await Promise.all(bundle.map((file) => readFile(join(app.root, ".output/server", file), "utf8")))).join(
    "\n",
  )
  expect(text).not.toContain("is not in the fs driver format")
}, 90_000)

test("a preset whose file system does not keep files gets a memory data mount, and the entry names the preset", async () => {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel" }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const source = await hamur.vfs.source("#hamur/server-entry", "server")
  expect(source).toContain(`defaultStorage("data", () => inMemoryDefault("data", "vercel"));`)
  expect(source).not.toContain("dataStorageDriver")
})
