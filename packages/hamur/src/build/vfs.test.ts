import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { createVfs, templateLoader, unlistedGenerator, virtualFileName } from "./vfs.ts"

const apps: FakeApp[] = []
const procs: Bun.Subprocess[] = []
afterEach(async () => {
  for (const proc of procs.splice(0)) proc.kill()
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

test("a template is loaded by the loader of its filename extension", () => {
  expect(
    ["a.ts", "a.mts", "a.cts", "a.tsx", "a.jsx", "a.json", "a.css", "a.js", "a.mjs", "a", "a.TS"].map(templateLoader),
  ).toEqual(["ts", "ts", "ts", "tsx", "jsx", "json", "css", "js", "js", "js", "ts"])
})

test("vfs.set takes a loader, js by default, and the dev client writes the file with its extension", () => {
  const vfs = createVfs()
  vfs.set("#hamur/a", "export default 1;")
  vfs.set("#hamur/b.json", "{}", "json")
  expect(vfs.loader("#hamur/a")).toBe("js")
  expect(vfs.loader("#hamur/b.json")).toBe("json")
  expect(virtualFileName("#hamur/a")).toBe("a.ts")
  expect(virtualFileName("#hamur/b.json", "json")).toBe("b.json.json")
  expect(virtualFileName("#hamur/c.tsx", "tsx")).toBe("c.tsx.tsx")
  vfs.delete("#hamur/b.json")
  expect(vfs.loader("#hamur/b.json")).toBe("js")
})

const TEMPLATES = `export default {
  framework: "fake",
  hooks: {
    "templates:extend": (templates) => templates.push(
      { filename: "options.ts", getContents: () => "export const x: number = 1;" },
      { filename: "data.json", getContents: () => '{ "answer": 42 }' },
      { filename: "style.css", getContents: () => "body { color: red }" },
    ),
  },
};`

const FILES = {
  "app/pages/index.ts": `import "#hamur/style.css";\nimport { x } from "#hamur/options.ts";\nimport data from "#hamur/data.json";\nexport default () => "page " + x + " " + data.answer;`,
  "GET /api/values": `import { x } from "#hamur/options.ts";\nimport data from "#hamur/data.json";\nexport default () => ({ x, answer: data.answer });`,
}

async function listen(root: string) {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop(true)
  const proc = Bun.spawn([process.execPath, join(root, ".output/server/index.mjs")], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdout: "ignore",
    stderr: "pipe",
  })
  procs.push(proc)
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://localhost:${port}/`)
      return `http://localhost:${port}`
    } catch {
      await Bun.sleep(50)
    }
  }
  throw new Error(`server did not start: ${await new Response(proc.stderr).text()}`)
}

test("hamur build passes with .ts, .json and .css templates imported by a page and a server route", async () => {
  const app = await createApp(FILES, TEMPLATES)
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const base = await listen(app.root)
  expect(await (await fetch(`${base}/api/values`)).json()).toEqual({ x: 1, answer: 42 })
  expect(await (await fetch(`${base}/`)).text()).toContain("page 1 42")
})

test("the plugin the dev SSR build and the dev client build use loads the same templates", async () => {
  const app = await createApp(FILES, TEMPLATES)
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  for (const target of ["server", "client"] as const) {
    await Bun.write(
      join(app.root, `entry-${target}.ts`),
      `import "#hamur/style.css";\nimport { x } from "#hamur/options.ts";\nimport data from "#hamur/data.json";\nconsole.log(x, data.answer);`,
    )
    const result = await Bun.build({
      entrypoints: [join(app.root, `entry-${target}.ts`)],
      root: app.root,
      target: target === "client" ? "browser" : "bun",
      plugins: [hamur.vfs.plugin(target)],
      throw: false,
    })
    expect(result.logs.filter((log) => log.level === "error").map(String)).toEqual([])
    expect(result.success).toBe(true)
  }
})

test("a #hamur/<name>/ id of an installed @hamur/<name> that modules does not list names the module to add", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "node_modules/@hamur/image/package.json": JSON.stringify({
      name: "@hamur/image",
      version: "1.0.0",
      type: "module",
      exports: { ".": "./index.js" },
    }),
    "node_modules/@hamur/image/index.js": "export default {};",
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await Bun.write(join(app.root, "entry.ts"), `import { options } from "#hamur/image/options";\nconsole.log(options);`)
  const result = await Bun.build({
    entrypoints: [join(app.root, "entry.ts")],
    root: app.root,
    target: "bun",
    plugins: [hamur.vfs.plugin("server")],
    throw: false,
  })
  expect(result.success).toBe(false)
  expect(result.logs.map(String).join("\n")).toContain(
    '#hamur/image/options is generated by @hamur/image: add it to modules in hamur.config.ts (import image from "@hamur/image")',
  )
  expect(unlistedGenerator("#hamur/image/options", app.root, ["@hamur/image"])).toBeUndefined()
  expect(unlistedGenerator("#hamur/nothing/options", app.root, [])).toBeUndefined()
  await expect(hamur.vfs.source("#hamur/nothing/options", "server")).rejects.toThrow(
    'Unknown virtual module "#hamur/nothing/options". Known:',
  )
})
