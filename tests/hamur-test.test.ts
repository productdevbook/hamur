import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
import { basename, join, sep } from "node:path"
import { createTestApp } from "../packages/hamur/src/test/app.ts"
import {
  beginTestApp,
  resolveSetup,
  startTestApp,
  type SetupOptions,
  type StartedTestApp,
} from "../packages/hamur/src/test/setup.ts"
import { createApp, type FakeApp } from "./utils/app.ts"
import { defineModule } from "../packages/hamur/src/kit/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const TEST_SOURCE = join(import.meta.dir, "../packages/hamur/src/test")
const MARKERS = ["hamur/test: ", "useTestContext", "startTestApp"]

let app: FakeApp
beforeAll(async () => {
  app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "/api/greet": `export default () => ({ hello: "world" });`,
    "/api/env": `export default () => ({ value: process.env.HAMUR_TEST_PROBE ?? null });`,
    "/api/fail": `import { createError } from "hamur/server";\nexport default () => { throw createError({ status: 418, message: "teapot" }); };`,
  })
})
afterAll(() => app.cleanup())

async function start(options: SetupOptions): Promise<StartedTestApp> {
  return startTestApp(resolveSetup({ rootDir: app.root, ...options }))
}

const testApp = (started: StartedTestApp, server: "in-process" | "bun" | "node" | "dev") =>
  createTestApp(app.root, server, () => started.served, started.close)

const answers = (origin: string) =>
  globalThis.fetch(origin).then(
    () => true,
    () => false,
  )

const portIsFree = (origin: string) => {
  const server = Bun.serve({ port: Number(new URL(origin).port), hostname: "127.0.0.1", fetch: () => new Response() })
  server.stop(true)
  return true
}

const alive = (pid: number | undefined) => {
  try {
    process.kill(pid!, 0)
    return true
  } catch {
    return false
  }
}

async function filesBelow(dir: string): Promise<string[]> {
  return (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.(?:m?js|html|json)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

describe("setup builds in place into a temp dir", () => {
  test("in process: no socket, the handler answers, and a built app holds none of hamur/test", async () => {
    const started = await start({})
    const served = testApp(started, "in-process")
    try {
      expect(started.served.origin).toBeUndefined()
      expect(started.children).toEqual([])
      expect(started.served.outputDir).toBe(join(started.tempDir, ".output"))
      expect(existsSync(join(app.root, ".hamur"))).toBe(false)
      expect(existsSync(join(app.root, ".output"))).toBe(false)

      expect((await served.fetch("/")).status).toBe(200)
      expect(await served.html("/")).toContain("home")
      expect(await served.$fetch("/api/greet")).toEqual({ hello: "world" })
      expect(await served.json("/api/greet")).toEqual({ hello: "world" })
      expect((await served.fetch("/api/fail")).status).toBe(418)
      await expect(served.$fetch("/api/fail")).rejects.toMatchObject({ status: 418 })
      expect(() => served.url()).toThrow("hamur/test: url() needs a port")
      expect(() => served.getServerLogs()).toThrow("hamur/test: getServerLogs() reads a server process")

      for (const marker of MARKERS) {
        const sources = await Promise.all(
          (await readdir(TEST_SOURCE))
            .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
            .map((file) => readFile(join(TEST_SOURCE, file), "utf8")),
        )
        expect(
          sources.some((source) => source.includes(marker)),
          marker,
        ).toBe(true)
      }
      const built = await filesBelow(started.served.outputDir)
      expect(built.some((file) => file.startsWith(join(started.served.outputDir, "public") + sep))).toBe(true)
      expect(built.some((file) => file.endsWith(join("server", "index.mjs")))).toBe(true)
      for (const file of built) {
        const text = await readFile(file, "utf8")
        for (const marker of MARKERS) expect(text.includes(marker), `${marker} in ${file}`).toBe(false)
      }
    } finally {
      await started.close()
    }
    expect(existsSync(started.tempDir)).toBe(false)
  }, 120_000)

  test("in process with a port: url() answers, and the port is free after close", async () => {
    const started = await start({ browser: true })
    const served = testApp(started, "in-process")
    const origin = started.served.origin!
    try {
      expect(origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
      expect(await (await globalThis.fetch(served.url("/api/greet"))).json()).toEqual({ hello: "world" })
    } finally {
      await started.close()
    }
    expect(await answers(origin)).toBe(false)
    expect(portIsFree(origin)).toBe(true)
    expect(existsSync(started.tempDir)).toBe(false)
  }, 120_000)

  test("env goes into process.env for the app in process and is put back after close", async () => {
    delete process.env.HAMUR_TEST_PROBE
    const started = await start({ env: { HAMUR_TEST_PROBE: "on" } })
    try {
      expect(process.env.HAMUR_TEST_PROBE as string | undefined).toBe("on")
      expect(await testApp(started, "in-process").json<{ value: string }>("/api/env")).toEqual({ value: "on" })
    } finally {
      await started.close()
    }
    expect(process.env.HAMUR_TEST_PROBE).toBeUndefined()
  }, 120_000)

  test("a bun child on a free port: fetch over HTTP, its logs, and no process, port or temp dir after close", async () => {
    const started = await start({ server: "bun", env: { HAMUR_TEST_PROBE: "child" } })
    const served = testApp(started, "bun")
    const origin = started.served.origin!
    const [child] = started.children
    try {
      expect(process.env.HAMUR_TEST_PROBE).toBeUndefined()
      expect(served.url()).toBe(`${origin}/`)
      expect((await served.fetch("/")).status).toBe(200)
      expect(await served.$fetch("/api/env")).toEqual({ value: "child" })
      expect(typeof served.getServerLogs()).toBe("string")
      expect(alive(child!.pid)).toBe(true)
    } finally {
      await started.close()
    }
    expect(alive(child!.pid)).toBe(false)
    expect(await answers(origin)).toBe(false)
    expect(portIsFree(origin)).toBe(true)
    expect(existsSync(started.tempDir)).toBe(false)
  }, 120_000)

  test("dev: true runs hamur dev with its buildDir in the temp dir, and stops it", async () => {
    const started = await start({ dev: true })
    const served = testApp(started, "dev")
    const origin = started.served.origin!
    const [child] = started.children
    try {
      expect(await served.html("/")).toContain("home")
      expect(await served.$fetch("/api/greet")).toEqual({ hello: "world" })
      expect(served.getServerLogs()).toContain("Local:")
      expect(existsSync(join(started.tempDir, ".hamur/dev"))).toBe(true)
      expect(existsSync(join(app.root, ".hamur"))).toBe(false)
    } finally {
      await started.close()
    }
    expect(alive(child!.pid)).toBe(false)
    expect(await answers(origin)).toBe(false)
    expect(existsSync(started.tempDir)).toBe(false)
  }, 120_000)

  test("a preset the chosen server cannot run fails before the build, and the temp dir is gone", async () => {
    const node = startTestApp(resolveSetup({ rootDir: app.root, server: "node" }))
    await expect(node).rejects.toThrow(
      `hamur/test: server "node" runs .output/server/index.mjs with node; build it with preset "node" (got "bun")`,
    )
    await expect(start({ server: "bun", preset: "static" })).rejects.toThrow(
      `hamur/test: preset "static" builds no server; use server "in-process"`,
    )
    await noLeftovers()
  }, 120_000)
})

const leftovers = () =>
  readdir(join(app.root, "node_modules/.cache")).then((names) =>
    names.filter((name) => name.startsWith(`hamur-test-${basename(app.root)}-`)),
  )

async function noLeftovers(): Promise<void> {
  const end = Date.now() + 30_000
  while ((await leftovers()).length && Date.now() < end) await Bun.sleep(50)
  expect(await leftovers()).toEqual([])
}

test("dev: true and the vitest runner take an imported module in overrides.use; an inline one is refused", async () => {
  const modApp = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "modules/mark.ts": `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "mark" }, setup(_options, hamur) { hamur.options.runtimeConfig.public.mark = "from-module"; } });\n`,
    "/api/mark": `import { useRuntimeConfig } from "hamur/server";\nexport default (event) => ({ mark: useRuntimeConfig(event).public.mark ?? null });\n`,
  })
  try {
    const mark = (await import(join(modApp.root, "modules/mark.ts"))).default
    for (const [options, server] of [
      [{ dev: true }, "dev"],
      [{ runner: "vitest" }, "bun"],
    ] as const) {
      const started = await startTestApp(
        resolveSetup({ rootDir: modApp.root, ...options, overrides: { use: [mark()] } }),
      )
      try {
        expect(
          await createTestApp(modApp.root, server, () => started.served, started.close).$fetch("/api/mark"),
        ).toEqual({ mark: "from-module" })
      } finally {
        await started.close()
      }
    }
    await expect(
      startTestApp(
        resolveSetup({ rootDir: modApp.root, dev: true, overrides: { use: [defineModule({ setup() {} })()] } }),
      ),
    ).rejects.toThrow(
      "hamur/test: overrides must be JSON for a build in another process; HAMUR_E1291 overrides.use[0] is a module no file exports; export it from a file of its own for a build in another process",
    )
  } finally {
    await modApp.cleanup()
  }
}, 240_000)

describe("a start that is closed, times out or meets a taken port", () => {
  test("a start closed before it finished fails and leaves no temp dir, and env is put back", async () => {
    delete process.env.HAMUR_TEST_PROBE
    const pending = beginTestApp(resolveSetup({ rootDir: app.root, env: { HAMUR_TEST_PROBE: "pending" } }))
    await pending.close()
    expect(process.env.HAMUR_TEST_PROBE).toBeUndefined()
    await expect(pending.started).rejects.toThrow("hamur/test: the test app was closed before it started")
    await pending.settled()
    await noLeftovers()
  }, 120_000)

  test("a build past setupTimeout fails with the deadline, not the hook's timeout", async () => {
    const pending = beginTestApp(resolveSetup({ rootDir: app.root, setupTimeout: 1 }))
    await expect(pending.started).rejects.toThrow("hamur/test: the test build did not finish within 1 ms")
    await pending.settled()
    await noLeftovers()
  }, 120_000)

  test("a bun child whose port another server holds fails instead of taking that server for the app", async () => {
    const foreign = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("foreign") })
    try {
      await expect(
        startTestApp(resolveSetup({ rootDir: app.root, server: "bun", port: foreign.port })),
      ).rejects.toThrow("hamur/test: bun .output/server/index.mjs exited with")
    } finally {
      await foreign.stop(true)
    }
    await noLeftovers()
  }, 120_000)

  test("a bun child gets the dotenv file's values while the parent's process.env is put back after the build", async () => {
    delete process.env.HAMUR_TEST_PROBE
    await app.write(".env.probe", "HAMUR_TEST_PROBE=from-file\n")
    const started = await start({ server: "bun", dotenv: ".env.probe" })
    try {
      expect(process.env.HAMUR_TEST_PROBE).toBeUndefined()
      expect(await testApp(started, "bun").$fetch("/api/env")).toEqual({ value: "from-file" })
      expect(started.served.logs!()).not.toContain("hamur/test listening on")
    } finally {
      await started.close()
    }
  }, 120_000)
})

describe("an app with app.baseURL /sub/", () => {
  let sub: FakeApp
  beforeAll(async () => {
    sub = await createApp(
      {
        "app/pages/index.ts": `export default () => "sub home";`,
        "/api/greet": `export default () => ({ hello: "sub" });`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "/sub/" } }));`,
    )
  })
  afterAll(() => sub.cleanup())

  for (const server of ["in-process", "bun"] as const) {
    test(`${server}: every helper joins the baseURL once`, async () => {
      const started = await startTestApp(resolveSetup({ rootDir: sub.root, server, browser: server === "in-process" }))
      const served = createTestApp(sub.root, server, () => started.served, started.close)
      try {
        expect(started.served.baseURL).toBe("/sub/")
        const origin = started.served.origin!
        expect(served.url()).toBe(`${origin}/sub/`)
        expect(served.url("/api/greet")).toBe(`${origin}/sub/api/greet`)
        expect(served.url("/sub/api/greet")).toBe(`${origin}/sub/api/greet`)
        for (const path of ["/", "/sub/", "/sub"]) expect(await served.html(path), path).toContain("sub home")
        expect((await served.fetch("/api/greet?x=1")).status).toBe(200)
        expect(await served.json("/sub/api/greet")).toEqual({ hello: "sub" })
        expect(await served.$fetch("/api/greet")).toEqual({ hello: "sub" })
        expect(await served.$fetch("/sub/api/greet")).toEqual({ hello: "sub" })
        expect(await (await globalThis.fetch(served.url("/api/greet"))).json()).toEqual({ hello: "sub" })
      } finally {
        await started.close()
      }
    }, 120_000)
  }
})
