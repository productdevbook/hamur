import { afterAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../../tests/utils/app.ts"
import { track } from "../../../../../tests/utils/processes.ts"
import { build } from "../../build/build.ts"
import { createContext } from "../../build/context.ts"
import { cliEnv } from "../../../../../tests/utils/cli-env.ts"
import type { Output } from "../output.ts"
import { startPreview } from "./preview.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

const CLI = join(import.meta.dir, "../../../bin/hamur.ts")
const apps: FakeApp[] = []
afterAll(async () => {
  await Promise.all(apps.map((app) => app.cleanup()))
})

async function builtWith(configPreset: string | undefined, buildPreset: string): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "/api/runtime": `export default () => ({ node: typeof globalThis.Bun === "undefined" });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake"${configPreset ? `, preset: ${JSON.stringify(configPreset)}` : ""} }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root, overrides: { preset: buildPreset } }))
  return app
}

async function built(preset: string): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "/api/runtime": `export default () => ({ node: typeof globalThis.Bun === "undefined" });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  return app
}

/** A preview of a server entry that answers every request with `answer`, started in this process. */
async function started(answer: string, host: string) {
  const app = await createApp(
    {
      ".output/server/index.mjs": `Bun.serve({ port: Number(process.env.PORT), hostname: process.env.HOST, idleTimeout: 0, fetch: () => ${answer} });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  const out = { line() {}, childStdout: "ignore" } as unknown as Output
  const server = await startPreview({ rootDir: app.root, host, port: 0, out })
  if ("unsupported" in server) throw new Error(server.unsupported.join("\n"))
  return server
}

function preview(root: string, port = "0") {
  const child = track(
    Bun.spawn([process.execPath, CLI, "preview", root, "--port", port, "--host", "127.0.0.1"], {
      env: cliEnv(),
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let output = ""
  const decoder = new TextDecoder()
  const read = (async () => {
    for await (const chunk of child.stdout) output += decoder.decode(chunk)
  })()
  void (async () => {
    for await (const chunk of child.stderr) output += decoder.decode(chunk)
  })()
  return {
    child,
    output: () => output,
    read,
    async url(): Promise<string> {
      for (let i = 0; i < 400; i++) {
        const match = output.match(/➜ Local: (\S+)/)
        if (match) return match[1]!
        if (child.exitCode !== null) break
        await Bun.sleep(25)
      }
      child.kill()
      throw new Error(`hamur preview did not print a URL:\n${output}`)
    },
  }
}

describe("hamur preview", () => {
  for (const [preset, node] of [
    ["bun", false],
    ["node", true],
  ] as const) {
    test(`the ${preset} preset runs its output with ${preset} and stops with the CLI`, async () => {
      const app = await built(preset)
      const run = preview(app.root)
      const url = await run.url()
      expect(await (await fetch(url)).text()).toContain("<h1>home</h1>")
      expect(await (await fetch(`${url}api/runtime`)).json()).toEqual({ node })
      run.child.kill("SIGTERM")
      await run.child.exited
      let closed = false
      for (let i = 0; i < 40 && !closed; i++) {
        closed = await fetch(url).then(
          () => false,
          () => true,
        )
        if (!closed) await Bun.sleep(25)
      }
      expect(closed).toBe(true)
    })
  }

  for (const preset of ["bun", "static", "standard"]) {
    test(`a second preview of the ${preset} preset on a port in use stops and the first keeps answering`, async () => {
      const app = await built(preset)
      const first = preview(app.root)
      const url = await first.url()
      const port = new URL(url).port
      const second = preview(app.root, port)
      expect(await second.child.exited).toBe(1)
      await second.read
      expect(second.output()).toContain(`Port ${port} is in use; pick another with --port`)
      for (let i = 0; i < 20; i++) expect((await fetch(url)).status).toBe(200)
      first.child.kill("SIGTERM")
      await first.child.exited
    })
  }

  test("the static preset serves .output/public with 404.html for unknown paths", async () => {
    const app = await built("static")
    const run = preview(app.root)
    const url = await run.url()
    expect(await (await fetch(`${url}about`)).text()).toContain("<h1>about</h1>")
    const missing = await fetch(`${url}nope`)
    expect(missing.status).toBe(404)
    expect(missing.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect((await fetch(`${url}api/runtime`)).status).toBe(404)
    run.child.kill("SIGTERM")
    await run.child.exited
  })

  test("it previews the preset the output was built with, not the one in the config", async () => {
    const generated = await builtWith(undefined, "static")
    const staticRun = preview(generated.root)
    expect(await (await fetch(await staticRun.url())).text()).toContain("<h1>home</h1>")
    staticRun.child.kill("SIGTERM")
    await staticRun.child.exited

    const node = await builtWith("bun", "node")
    const nodeRun = preview(node.root)
    const url = await nodeRun.url()
    expect(await (await fetch(`${url}api/runtime`)).json()).toEqual({ node: true })
    nodeRun.child.kill("SIGTERM")
    await nodeRun.child.exited
  })

  test("the standard preset runs its fetch export under Bun.serve with .output/public beside it", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "public/robots.txt": "User-agent: *\n",
        "/api/runtime": `export default () => ({ node: typeof globalThis.Bun === "undefined" });`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "standard" }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    const run = preview(app.root)
    const url = await run.url()
    expect(await (await fetch(`${url}robots.txt`)).text()).toBe("User-agent: *\n")
    expect(await (await fetch(url)).text()).toContain("<h1>home</h1>")
    expect((await fetch(`${url}api/runtime`)).status).toBe(200)
    run.child.kill("SIGTERM")
    await run.child.exited
  })

  test("a platform preset prints its preview command and exits 0", async () => {
    const app = await built("vercel")
    const run = preview(app.root)
    expect(await run.child.exited).toBe(0)
    await run.read
    expect(run.output()).toContain('hamur preview does not run the "vercel" preset locally')
    expect(run.output()).toContain("vercel deploy --prebuilt")
  })

  test("a server that never answers the probe is given up at the deadline", async () => {
    const server = await started("new Promise(() => {})", "127.0.0.1")
    expect(await server.started).toBe("the server did not answer within 10 s")
    await server.close()
  }, 20_000)

  test("an IPv6 host is written in brackets and probed", async () => {
    const server = await started("new Response()", "::1")
    expect(server.url).toBe(`http://[::1]:${server.port}/`)
    expect(await server.started).toBeUndefined()
    await server.close()
  }, 20_000)

  test("without a build it says to run hamur build", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "x";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
    )
    apps.push(app)
    const run = preview(app.root)
    expect(await run.child.exited).toBe(1)
    await run.read
    expect(run.output()).toContain("Run `hamur build` first")
  })
})
