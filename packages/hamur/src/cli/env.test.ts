import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const CLI = join(import.meta.dir, "../../bin/hamur.ts")
const apps: FakeApp[] = []
afterAll(async () => {
  await Promise.all(apps.map((app) => app.cleanup()))
})

function cleanEnv(): Record<string, string> {
  const { NODE_ENV: _node, API_BASE: _base, ...env } = process.env
  return env as Record<string, string>
}

test("hamur build and hamur preview load .env.production, not .env.development, when NODE_ENV starts unset", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "/api/env": `export default () => ({ v: process.env.API_BASE, n: process.env.NODE_ENV });`,
      ".env.production": "API_BASE=prod\n",
      ".env.development": "API_BASE=dev\n",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", runtimeConfig: { public: { apiBase: process.env.API_BASE ?? "unset" } } }));`,
  )
  apps.push(app)

  const built = Bun.spawn([process.execPath, CLI, "build", app.root], {
    cwd: app.root,
    env: cleanEnv(),
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(built.stdout).text(),
    new Response(built.stderr).text(),
    built.exited,
  ])
  expect(code, out + err).toBe(0)
  const bundle = await Bun.file(join(app.root, ".output/server/index.mjs")).text()
  expect(bundle).toMatch(/"?apiBase"?:"prod"/)
  expect(bundle).not.toMatch(/"?apiBase"?:"dev"/)

  const child = Bun.spawn([process.execPath, CLI, "preview", app.root, "--port", "0", "--host", "127.0.0.1"], {
    cwd: app.root,
    env: cleanEnv(),
    stdout: "pipe",
    stderr: "pipe",
  })
  try {
    let output = ""
    const decoder = new TextDecoder()
    for (const stream of [child.stdout, child.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    }
    let url: string | undefined
    for (let i = 0; i < 400 && !url; i++) {
      url = output.match(/➜ Local: (\S+)/)?.[1]
      if (!url) await Bun.sleep(25)
    }
    expect(url, output).toBeString()
    expect(await (await fetch(new URL("/api/env", url))).json()).toEqual({ v: "prod", n: "production" })
  } finally {
    child.kill()
    await child.exited
  }
}, 30_000)

test("a variable set in the shell still wins over the production files", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      ".env.production": "API_BASE=prod\n",
      ".env.development": "API_BASE=dev\n",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", runtimeConfig: { public: { apiBase: process.env.API_BASE ?? "unset" } } }));`,
  )
  apps.push(app)
  const built = Bun.spawn([process.execPath, CLI, "build", app.root], {
    cwd: app.root,
    env: { ...cleanEnv(), API_BASE: "shell" },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(built.stdout).text(),
    new Response(built.stderr).text(),
    built.exited,
  ])
  expect(code, out + err).toBe(0)
  expect(await Bun.file(join(app.root, ".output/server/index.mjs")).text()).toMatch(/"?apiBase"?:"shell"/)
}, 30_000)
