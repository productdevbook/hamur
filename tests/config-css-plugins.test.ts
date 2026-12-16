import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, writeDoorFiles } from "./utils/app.ts"
import { freePort } from "./utils/ports.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const linksOf = (html: string) => [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]!)

const LAYER = {
  "base/hamur.config.ts": 'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));\n',
  "base/app/theme.css": ".layer-mark{color:red}",
  "base/app/plugins/theme.ts": `import "../theme.css";\nexport default () => {};\n`,
  "app/main.css": ".app-mark{color:blue}",
}

const push = (name: string) => `export default () => { (globalThis.__order ??= []).push(${JSON.stringify(name)}); };\n`

const PACKAGE = {
  "node_modules/@acme/analytics/package.json": JSON.stringify({
    name: "@acme/analytics",
    type: "module",
    exports: { "./plugin": "./plugin.js", "./chart": "./chart.js" },
  }),
  "node_modules/@acme/analytics/plugin.js": push("analytics"),
  "node_modules/@acme/analytics/chart.js": `globalThis.__chart = "chart-plugin-marker";\n${push("chart")}`,
  "app/plugins/local.ts": push("local"),
  "app/plugins/analytics.ts": `export { default } from "@acme/analytics/plugin";\n`,
  "app/plugins/chart.client.ts": `export { default } from "@acme/analytics/chart";\n`,
  "app/plugins/tail.ts": push("tail"),
}

/** The text of each linked stylesheet, in link order. */
async function sheets(origin: string, links: string[]): Promise<string> {
  let css = ""
  for (const href of links) css += `${await (await fetch(new URL(href, origin))).text()}\n`
  return css
}

function expectLayerFirst(css: string): void {
  expect(css.indexOf("layer-mark")).toBeGreaterThan(-1)
  expect(css.indexOf("app-mark")).toBeGreaterThan(css.indexOf("layer-mark"))
}

test("build: the app root's stylesheet and a layer plugin's are linked on every page, the layer's first; a re-exported package plugin runs as a local one", async () => {
  const app = await createApp(
    {
      ...LAYER,
      ...PACKAGE,
      "app/app.ts": `import "./main.css";\nexport default () => "ROOT";\n`,
      "app/pages/index.ts": `export default () => "home";\n`,
      "app/pages/about.ts": `export default () => "about";\n`,
      "GET /order": `export default () => Response.json(globalThis.__order ?? []);\n`,
    },
    `import base from "./base/hamur.config.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [base()] }));`,
  )
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root })
  const names = (source: string) => [...source.matchAll(/name: "([^"]+)".*load: /g)].map((match) => match[1])
  expect(names(await hamur.vfs.source("#hamur/plugins", "client"))).toEqual([
    "analytics",
    "chart",
    "local",
    "tail",
    "theme",
  ])
  expect(names(await hamur.vfs.source("#hamur/plugins", "server"))).toEqual(["analytics", "local", "tail", "theme"])
  await build(hamur)

  const served = await serveOutput(app.root, "bun")
  cleanups.push(served.stop)
  for (const path of ["/", "/about"]) {
    const links = linksOf(await (await fetch(`${served.origin}${path}`)).text())
    expectLayerFirst(await sheets(served.origin, links))
  }
  const order = (await (await fetch(`${served.origin}/order`)).json()) as string[]
  expect(order.length).toBeGreaterThan(0)
  expect(order).toEqual(Array.from({ length: order.length / 3 }, () => ["analytics", "local", "tail"]).flat())

  const text = async (dir: string) => {
    const files = (await readdir(join(app.root, ".output", dir), { recursive: true })).filter((file) =>
      /\.m?js$/.test(file),
    )
    return (await Promise.all(files.map((file) => Bun.file(join(app.root, ".output", dir, file)).text()))).join("\n")
  }
  expect(await text("public")).toContain("chart-plugin-marker")
  expect(await text("server")).not.toContain("chart-plugin-marker")
}, 90_000)

test("hamur dev: the app root's stylesheet and a layer plugin's are linked on every page, the layer's first", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-global-imports-"))
  cleanups.push(() => rm(root, { recursive: true, force: true }))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import base from "./base/hamur.config.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [base()] }));\n`,
  )
  await writeDoorFiles(root, {
    ...LAYER,
    "app/app.ts": `import { Outlet } from "@hamur/adapter-html";\nimport "./main.css";\nexport default (): string => \`<div class="root">\${Outlet()}</div>\`;\n`,
  })
  await linkPackages(root)
  const port = await freePort()
  const base = `http://localhost:${port}`
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr])
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  cleanups.push(async () => {
    await stopProcess(proc)
  })
  const until = async <T>(read: () => Promise<T>, done: (value: T) => boolean, what: string): Promise<T> => {
    const end = Date.now() + 30_000
    let last: T | undefined
    while (Date.now() < end) {
      try {
        last = await read()
        if (done(last)) return last
      } catch {}
      await Bun.sleep(100)
    }
    throw new Error(`Timed out waiting for ${what}; last ${JSON.stringify(last)}\n${output}`)
  }
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
  )
  for (const path of ["/", "/about"]) {
    const css = await until(
      async () => sheets(base, linksOf(await (await fetch(`${base}${path}`)).text())),
      (text) => text.includes("layer-mark") && text.includes("app-mark"),
      `the stylesheets of ${path}`,
    )
    expectLayerFirst(css)
  }
}, 90_000)
