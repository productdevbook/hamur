import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import {
  absoluteImport,
  createVfs,
  relativeImports,
  templateLoader,
  unlistedGenerator,
  virtualFileName,
} from "./vfs.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function tree(files: Record<string, string>): Promise<string> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-vfs-")))
  dirs.push(root)
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
}

test("a virtual module loads from memory under its own name, and an app file and a package resolve from its folder, from any working directory", async () => {
  const root = await tree({
    "package.json": JSON.stringify({ name: "app", type: "module", sideEffects: false }),
    "app/x.ts": "export const x = 1;",
    "node_modules/pkg/package.json": JSON.stringify({ name: "pkg", type: "module", exports: "./index.js" }),
    "node_modules/pkg/index.js": "export const y = 2;",
    "entry.ts": `import value from "#hamur/entry";\nconsole.log(value);`,
  })
  expect(process.cwd().startsWith(root)).toBe(false)
  const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
  vfs.set(
    "#hamur/entry",
    (_target, module) =>
      `import { x } from ${JSON.stringify(module.importPath(join(root, "app/x.ts")))};\nimport { y } from "pkg";\nimport "#hamur/side";\nexport default x + y;\n`,
  )
  vfs.set("#hamur/side", `globalThis.__hamurSide = "kept";\n`)
  const plugin = vfs.plugin("server")
  const resolved: string[] = []
  const counted: Bun.BunPlugin = {
    name: plugin.name,
    setup(build) {
      return plugin.setup(
        new Proxy(build, {
          get(target, key) {
            if (key === "onResolve")
              return (constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) =>
                target.onResolve(constraints, (args) => {
                  resolved.push(args.path)
                  return callback(args)
                })
            const value = Reflect.get(target, key)
            return typeof value === "function" ? value.bind(target) : value
          },
        }),
      )
    },
  }
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    root,
    outdir: join(root, "out"),
    target: "bun",
    sourcemap: "external",
    plugins: [counted],
    throw: false,
  })
  expect(result.logs.filter((log) => log.level === "error").map(String)).toEqual([])
  expect(result.success).toBe(true)
  expect(resolved.toSorted()).toEqual(["#hamur/entry", "#hamur/side"])
  const code = await result.outputs.find((output) => output.kind === "entry-point")!.text()
  expect(code).toContain("kept")
  const map = JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text()) as {
    sources: string[]
  }
  expect(map.sources).toContain("hamur-virtual:#hamur/entry")
  expect(map.sources.filter((source) => source.startsWith("/") || source.includes(".hamur"))).toEqual([])
})

for (const target of ["client", "server"] as const)
  for (const outside of [false, true])
    test(`the ${target} build resolves every import of a virtual module from its folder${outside ? ", with buildDir outside rootDir" : ""}`, async () => {
      const root = await tree({
        "package.json": JSON.stringify({ name: "app", type: "module", imports: { "#app/*": "./app/*" } }),
        "app/x.ts": `export const x = "relative-file";`,
        "app/y.ts": `export const y = "imports-key";`,
        "app/lazy.ts": `export const lazy = "lazy-file";`,
        "node_modules/pkg/package.json": JSON.stringify({ name: "pkg", type: "module", exports: "./index.js" }),
        "node_modules/pkg/index.js": `export const z = "from-package";`,
        "node_modules/jsxlib/package.json": JSON.stringify({
          name: "jsxlib",
          type: "module",
          exports: { "./jsx-runtime": "./jsx.js", "./jsx-dev-runtime": "./jsx.js" },
        }),
        "node_modules/jsxlib/jsx.js": `export const jsx = (type) => "from-jsxlib " + type;\nexport const jsxs = jsx, jsxDEV = jsx, Fragment = "";`,
      })
      const buildDir = outside ? await tree({}) : join(root, ".hamur")
      const vfs = createVfs({ buildDir, rootDir: root })
      vfs.set("#hamur/entry", (_target, module) =>
        [
          `import { x } from ${JSON.stringify(module.importPath(join(root, "app/x.ts")))};`,
          `import { y } from "#app/y.ts";`,
          `import { z } from "pkg";`,
          `import view from "#hamur/view";`,
          `import data from "#hamur/data.json";`,
          `console.log(x, y, z, view, data.answer);`,
          `import(${JSON.stringify(module.importPath(join(root, "app/lazy.ts")))}).then(({ lazy }) => console.log(lazy));`,
        ].join("\n"),
      )
      vfs.set("#hamur/view", "export default <main />;", "tsx")
      vfs.set("#hamur/data.json", `{ "answer": 42 }`, "json")
      const result = await Bun.build({
        entrypoints: ["#hamur/entry"],
        root,
        outdir: join(root, "out"),
        naming: { entry: "entry.js", chunk: "[name]-[hash].js" },
        target: target === "client" ? "browser" : "bun",
        splitting: true,
        metafile: true,
        jsx: { runtime: "automatic", importSource: "jsxlib", development: false },
        plugins: [vfs.plugin(target)],
        throw: false,
      })
      expect(result.logs.filter((log) => log.level === "error").map(String)).toEqual([])
      const proc = Bun.spawn([process.execPath, join(root, "out/entry.js")], { stdout: "pipe", stderr: "pipe" })
      expect([await new Response(proc.stderr).text(), await new Response(proc.stdout).text()]).toEqual([
        "",
        "relative-file imports-key from-package from-jsxlib main 42\nlazy-file\n",
      ])
      const { inputs, outputs } = result.metafile!
      expect(Object.keys(inputs)).toEqual(
        expect.arrayContaining(["hamur-virtual:#hamur/entry", "hamur-virtual:#hamur/view"]),
      )
      expect(inputs["hamur-virtual:#hamur/entry"]!.imports.map(({ path }) => path)).toContain(
        "hamur-virtual:#hamur/view",
      )
      expect(Object.values(outputs).map(({ entryPoint }) => entryPoint)).toContain("hamur-virtual:#hamur/entry")
      expect(Object.keys(inputs).filter((input) => input.includes("virtual/"))).toEqual([])
    })

test("a virtual entry's output is named hamur-virtual:<id> for a root as the OS temp dir spells it and for one through a link", async () => {
  const given = await mkdtemp(join(tmpdir(), "hamur-vfs-"))
  const link = `${await realpath(given)}-link`
  await symlink(await realpath(given), link, "junction")
  dirs.push(link, given)
  for (const root of [given, link]) {
    const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
    vfs.set("#hamur/entry", "export default 1;\n")
    const result = await Bun.build({
      entrypoints: ["#hamur/entry"],
      root,
      outdir: join(root, "out"),
      target: "browser",
      metafile: true,
      plugins: [vfs.plugin("client")],
      throw: false,
    })
    expect(result.logs.filter((log) => log.level === "error").map(String)).toEqual([])
    expect(Object.values(result.metafile!.outputs).map((output) => output.entryPoint)).toEqual([
      "hamur-virtual:#hamur/entry",
    ])
  }
})

test("an import of a file on another Windows drive is not flagged, since no relative path reaches it", () => {
  const from = "C:\\Temp\\APPDIR~1\\Local\\Temp\\hamur-app-x\\.hamur\\virtual\\client\\client-entry.ts"
  const other = `import { mount } from "D:/a/hamur/hamur/packages/adapter-vue/src/runtime/client.ts";\nmount();\n`
  const same = `import { x } from "C:/Temp/APPDIR~1/Local/Temp/hamur-app-x/app/x.ts";\nx();\n`
  expect(absoluteImport(other, "ts", from)).toBeUndefined()
  expect(absoluteImport(same, "ts", from)).toBe("C:/Temp/APPDIR~1/Local/Temp/hamur-app-x/app/x.ts")
  expect(absoluteImport(`import { y } from "/app/y.ts";\ny();\n`, "ts", "/app/.hamur/virtual/client/a.ts")).toBe(
    "/app/y.ts",
  )
})

test("a production build warns once for a template that imports a file by its absolute path", async () => {
  const root = await tree({ "app/x.ts": "export const x = 1;" })
  const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root, checkImports: true })
  const file = join(root, "app/x.ts")
  vfs.setTemplate("#hamur/blob/drivers", `export { x } from ${JSON.stringify(file)};\n`)
  await writeFile(join(root, "entry.ts"), `import { x } from "#hamur/blob/drivers";\nconsole.log(x);`)
  const records: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void records.push(record) })
  try {
    for (let run = 0; run < 2; run++) {
      const result = await Bun.build({
        entrypoints: [join(root, "entry.ts")],
        target: "bun",
        plugins: [vfs.plugin("server")],
        throw: false,
      })
      expect(result.success).toBe(true)
    }
  } finally {
    remove()
  }
  expect(records.filter((record) => record.level === "warn").map((record) => record.msg)).toEqual([
    `#hamur/blob/drivers imports ${JSON.stringify(file)} by its absolute path, so the output depends on the build directory: write module.importPath(file) in its getContents`,
  ])
})

test("a module Hamur writes loads with each import of a file by its path from the module, and its strings as written", () => {
  const kept = [
    `Array.from("/app/x");`,
    `const api = from("/api");`,
    `export const site = { description: "Moved from '/old-site'" };`,
    `export const head = "<script>import('/sw.js')</script>";`,
    'export const t = `from "/app/t.ts"`;',
    `// import "/app/comment.ts"`,
    `import d from "react";`,
  ]
  expect(
    relativeImports(
      [
        `import a from "/app/app/pages/a.tsx";`,
        `export * from '/app/b.ts';`,
        `export default () => import("/app/app/pages/c.tsx");`,
        `import("/app/O\\'Brien/'d'.ts");`,
        `export { e } from '/app/O\\'Brien/"e".ts';`,
        ...kept,
      ].join("\n"),
      "/app/.hamur/virtual/server/routes.ts",
      false,
    ),
  ).toBe(
    [
      `import a from "../../../app/pages/a.tsx";`,
      `export * from "../../../b.ts";`,
      `export default () => import("../../../app/pages/c.tsx");`,
      `import("../../../O'Brien/'d'.ts");`,
      `export { e } from "../../../O'Brien/\\"e\\".ts";`,
      ...kept,
    ].join("\n"),
  )
})

test("a module Hamur writes that imports no file by its absolute path loads as written; an escaped absolute path is still rewritten", () => {
  const data = `export default {"routes":{"index":{"js":["/_hamur/a.js"]}},"from":"/x","import":"/y"};`
  expect(relativeImports(data, "/app/.hamur/virtual/server/manifest.ts", false)).toBe(data)
  expect(relativeImports(`import("\\/app\\/x.ts");`, "/app/.hamur/virtual/server/routes.ts", false)).toBe(
    `import("../../../x.ts");`,
  )
})

test("a comment between from or import( and the absolute specifier does not skip the rewrite", () => {
  const path = "/app/.hamur/virtual/server/a.ts"
  expect(relativeImports(`const m = import(/* @vite-ignore */ "/app/x.ts");`, path, false)).toBe(
    `const m = import(/* @vite-ignore */ "../../../x.ts");`,
  )
  expect(relativeImports(`export * from // c\n"/app/x.ts";`, path, false)).toBe(`export * from // c\n"../../../x.ts";`)
  expect(relativeImports(`import x from /* a */ /* b */ '/app/x.ts';`, path, false)).toBe(
    `import x from /* a */ /* b */ "../../../x.ts";`,
  )
})

test("with buildDir outside rootDir a virtual module resolves from a folder under rootDir, so a template's bare import resolves as from the app", async () => {
  const root = await tree({
    "package.json": JSON.stringify({ name: "app", type: "module" }),
    "node_modules/some-pkg/package.json": JSON.stringify({ name: "some-pkg", type: "module", exports: "./index.js" }),
    "node_modules/some-pkg/index.js": `export const x = "from-pkg";`,
    "entry.ts": `import { x } from "#hamur/t";\nconsole.log(x);`,
  })
  const buildDir = await tree({})
  const vfs = createVfs({ buildDir, rootDir: root })
  vfs.setTemplate("#hamur/t", `export { x } from "some-pkg";\n`)
  expect(vfs.path("#hamur/t", "server")).toBe(join(root, "node_modules/.hamur/virtual/server/t.ts"))
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    target: "bun",
    plugins: [vfs.plugin("server")],
    throw: false,
  })
  expect(result.logs.filter((log) => log.level === "error").map(String)).toEqual([])
  expect(await result.outputs[0]!.text()).toContain("from-pkg")
  expect(createVfs({ buildDir: join(root, ".hamur"), rootDir: root }).path("#hamur/t", "client")).toBe(
    join(root, ".hamur/virtual/client/t.ts"),
  )
})

const apps: FakeApp[] = []
const procs: Bun.Subprocess[] = []
afterEach(async () => {
  for (const proc of procs.splice(0)) proc.kill()
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

test("an id without the #hamur/ prefix is refused", () => {
  const vfs = createVfs({ buildDir: "/app/.hamur", rootDir: "/app" })
  expect(() => vfs.set("a/b", "")).toThrow('HAMUR_E1443 Virtual module ids start with "#hamur/": got "a/b"')
})

test("an id with an empty, . or .. segment is refused, so no two ids have one path", () => {
  const vfs = createVfs({ buildDir: "/app/.hamur", rootDir: "/app" })
  for (const id of ["#hamur/a/../b", "#hamur/./b", "#hamur/a//b", "#hamur/../../etc/x"])
    expect(() => vfs.set(id, "")).toThrow(
      `HAMUR_E1444 A virtual module id has no empty, "." or ".." segment: got "${id}"`,
    )
  vfs.set("#hamur/a/b", "")
  expect(vfs.has("#hamur/a/b")).toBe(true)
})

test("a template is loaded by the loader of its filename extension", () => {
  expect(
    ["a.ts", "a.mts", "a.cts", "a.tsx", "a.jsx", "a.json", "a.css", "a.js", "a.mjs", "a", "a.TS"].map(templateLoader),
  ).toEqual(["ts", "ts", "ts", "tsx", "jsx", "json", "css", "js", "js", "js", "ts"])
})

test("vfs.set takes a loader, js by default, and the dev client writes the file with its extension", () => {
  const vfs = createVfs({ buildDir: "/app/.hamur", rootDir: "/app" })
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

const TEMPLATES = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  hooks: {
    "templates:extend": (templates) => templates.push(
      { filename: "options.ts", getContents: () => "export const x: number = 1;" },
      { filename: "data.json", getContents: () => '{ "answer": 42 }' },
      { filename: "style.css", getContents: () => "body { color: red }" },
    ),
  },
}));`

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
    '#hamur/image/options is generated by @hamur/image: add image() to use in hamur.config.ts (import image from "@hamur/image")',
  )
  expect(unlistedGenerator("#hamur/image/options", app.root, ["@hamur/image"])).toBeUndefined()
  expect(unlistedGenerator("#hamur/nothing/options", app.root, [])).toBeUndefined()
  await expect(hamur.vfs.source("#hamur/nothing/options", "server")).rejects.toThrow(
    'Unknown virtual module "#hamur/nothing/options". Known:',
  )
})
