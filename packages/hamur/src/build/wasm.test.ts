import { afterEach, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { addWasm, quadWasm, shapesWasm } from "../../../../tests/utils/wasm.ts"
import { findWorkerd, serveWorkerd } from "../../../../tests/utils/workerd.ts"
import { parse } from "../shared/serialize.ts"
import { assetName, sha256Hex } from "./asset-name.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { queryPlugin } from "./query.ts"
import { findWasmFiles, readWasmInterface, wasmDeclarations, wasmPlugin } from "./wasm.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const DEFAULT_IMPORT = `app/pages/index.ts: HAMUR_E1451 "../add.wasm" has no default export; import its exports by name, or use ?init or ?module`

const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function wasmApp(
  files: Record<string, string>,
  preset: string,
  binaries: Record<string, Uint8Array> = { "app/add.wasm": addWasm() },
): Promise<FakeApp> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
  )
  apps.push(app)
  for (const [file, bytes] of Object.entries(binaries)) await Bun.write(join(app.root, file), bytes)
  return app
}

const SERVER_FILES: Record<string, string> = {
  "app/wasm/host.ts": `export const double = (n: number): number => n * 2;\n`,
  "app/pages/index.ts": `import { read } from "hamur/app";\nimport init from "../add.wasm?init";\nconst loadSum = async () => ((await init()).exports.add as (a: number, b: number) => number)(1, 2);\nexport const reads = { sum: read(loadSum) };\nexport default () => "home";\n`,
  "GET /add": `import { add } from "../../app/add.wasm";\nexport default () => String(add(1, 2));`,
  "GET /module": `import mod from "../../app/add.wasm?module";\nexport default () => String(mod instanceof WebAssembly.Module);`,
  "GET /quad": `import { quad } from "../../app/wasm/quad.wasm";\nexport default () => String(quad(3));`,
  "GET /url": `import url from "../../app/add.wasm?url";\nexport default () => url;`,
}
const SERVER_BINARIES = () => ({ "app/add.wasm": addWasm(), "app/wasm/quad.wasm": quadWasm("./host.ts") })
const payload = (html: string) =>
  parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!) as {
    reads: Record<string, unknown>
  }
const ADD_NAME = assetName("add.wasm", sha256Hex(addWasm()))

describe("readWasmInterface", () => {
  test("reads add's signature from the type, function and export sections", () => {
    expect(readWasmInterface(addWasm())).toEqual({
      imports: [],
      exports: [{ name: "add", kind: "function", type: { params: ["i32", "i32"], results: ["i32"] } }],
    })
  })

  test("an imported function is typed and counts first in the function index space", () => {
    expect(readWasmInterface(quadWasm("./host.ts"))).toEqual({
      imports: [{ module: "./host.ts", name: "double", kind: "function", type: { params: ["i32"], results: ["i32"] } }],
      exports: [{ name: "quad", kind: "function", type: { params: ["i32"], results: ["i32"] } }],
    })
  })

  test("the declarations type i64 as bigint, several results as a tuple, none as void, a memory and a global as their objects", () => {
    expect(wasmDeclarations(readWasmInterface(shapesWasm()))).toBe(
      [
        "declare const __wasm0: (a: bigint, b: number) => [number, number];",
        "export { __wasm0 as split };",
        "declare const __wasm1: () => void;",
        "export { __wasm1 as none };",
        "declare const __wasm2: WebAssembly.Memory;",
        "export { __wasm2 as memory };",
        "declare const __wasm3: WebAssembly.Global;",
        "export { __wasm3 as count };",
        "declare const __wasm4: () => void;",
        `export { __wasm4 as "my-name" };`,
        "",
      ].join("\n"),
    )
    expect(wasmDeclarations(readWasmInterface(addWasm()))).toBe(
      "declare const __wasm0: (a: number, b: number) => number;\nexport { __wasm0 as add };\n",
    )
  })

  test("a file that is not WebAssembly fails with the bad magic number", () => {
    expect(() => readWasmInterface(new TextEncoder().encode("not wasm at all"))).toThrow(
      "not a WebAssembly module (bad magic number)",
    )
    expect(() => readWasmInterface(addWasm().slice(0, 12))).toThrow("not a WebAssembly module (truncated)")
  })
})

test("an app with no shared/ and no server/ directory gets no wasm declarations and no error; node_modules and dot directories are not walked", async () => {
  const app = await wasmApp({}, "bun", { "app/node_modules/pkg/x.wasm": addWasm(), "app/.cache/y.wasm": addWasm() })
  const hamur = await createContext({ rootDir: app.root })
  expect(await Bun.file(join(app.root, "shared")).exists()).toBe(false)
  expect(await findWasmFiles(hamur)).toEqual([])
  expect(await Bun.file(join(app.root, ".hamur/types/files")).exists()).toBe(false)
  expect(
    JSON.parse(await Bun.file(join(app.root, ".hamur/tsconfig.json")).text()).compilerOptions.allowArbitraryExtensions,
  ).toBeUndefined()
  await Bun.write(join(app.root, "app/add.wasm"), addWasm())
  expect(await findWasmFiles(hamur)).toEqual([join(app.root, "app/add.wasm")])
})

for (const runtime of ["bun", "node"] as const) {
  test(`on ${runtime}, ?init gives 3 in a read of a rendered page, import { add } and an import resolved from the file's directory work, ?module is a WebAssembly.Module, and the file is copied to .output/server/wasm/`, async () => {
    const { root } = await wasmApp(SERVER_FILES, runtime, SERVER_BINARIES())
    await build(await createContext({ rootDir: root }))
    expect((await readdir(join(root, ".output/server/wasm"))).sort()).toEqual(
      [ADD_NAME, assetName("quad.wasm", sha256Hex(quadWasm("./host.ts")))].sort(),
    )
    const served = await serveOutput(root, runtime)
    servers.push(served)
    expect(payload(await (await fetch(`${served.origin}/`)).text()).reads.index).toEqual({ sum: 3 })
    expect(await (await fetch(`${served.origin}/add`)).text()).toBe("3")
    expect(await (await fetch(`${served.origin}/module`)).text()).toBe("true")
    expect(await (await fetch(`${served.origin}/quad`)).text()).toBe("12")
    expect(await (await fetch(`${served.origin}/url`)).text()).toBe(`/_hamur/${ADD_NAME}`)
  }, 120_000)
}

test("the client compiles the asset URL with compileStreaming whatever build.assetsInlineLimit is, and ?url names the same file", async () => {
  const { root } = await wasmApp(
    {
      "app/pages/index.ts": `import { add } from "../add.wasm";\nimport init from "../add.wasm?init";\nimport url from "../add.wasm?url";\nif (typeof window !== "undefined") Object.assign(window, { sums: () => [add(1, 2), init, url] });\nexport default () => "home";`,
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", build: { assetsInlineLimit: 1000000 } }));`,
    },
    "bun",
  )
  await build(await createContext({ rootDir: root }))
  const dir = join(root, ".output/public/_hamur")
  expect(await readdir(dir)).toContain(ADD_NAME)
  expect(await Bun.file(join(dir, ADD_NAME)).bytes()).toEqual(addWasm())
  const client = (
    await Promise.all(
      (await readdir(dir)).filter((file) => file.endsWith(".js")).map((file) => readFile(join(dir, file), "utf8")),
    )
  ).join("\n")
  expect(client).toContain(`WebAssembly.compileStreaming(fetch("/_hamur/${ADD_NAME}"))`)
  expect(client).not.toContain("data:application/wasm")
}, 120_000)

test("?init loads the binary again after a failed load, and keeps the module once it compiled", async () => {
  const app = await wasmApp({ "app/load.ts": `export { default } from "./add.wasm?init";\n` }, "bun")
  const hamur = await createContext({ rootDir: app.root })
  const url = async () => "/add.wasm"
  const bundle = await Bun.build({
    entrypoints: [join(app.root, "app/load.ts")],
    target: "browser",
    plugins: [queryPlugin(hamur, url, "client"), wasmPlugin(hamur, url, "client")],
  })
  const file = join(app.root, "load.mjs")
  await Bun.write(file, await bundle.outputs[0]!.text())
  const { default: init } = (await import(file)) as { default: () => Promise<WebAssembly.Instance> }

  const web = WebAssembly as unknown as {
    compileStreaming?: (source: Promise<Response>) => Promise<WebAssembly.Module>
  }
  const { compileStreaming } = web
  const { fetch } = globalThis
  let requests = 0
  globalThis.fetch = (async () => {
    if (++requests === 1) throw new TypeError("offline")
    return new Response(addWasm())
  }) as unknown as typeof fetch
  web.compileStreaming = async (source) => WebAssembly.compile(await (await source).arrayBuffer())
  try {
    await expect(init()).rejects.toThrow("offline")
    const { exports } = await init()
    expect((exports.add as (a: number, b: number) => number)(1, 2)).toBe(3)
    await init()
    expect(requests).toBe(2)
  } finally {
    globalThis.fetch = fetch
    web.compileStreaming = compileStreaming
  }
}, 60_000)

test("a default import of the plain form fails with the message; ?init of a file that is not .wasm fails", async () => {
  const plain = await wasmApp(
    { "app/pages/index.ts": `import add from "../add.wasm";\nexport default () => String(add);` },
    "bun",
  )
  await expect(build(await createContext({ rootDir: plain.root }))).rejects.toThrow(DEFAULT_IMPORT)
  const named = await wasmApp(
    { "app/pages/index.ts": `import { default as add } from "../add.wasm";\nexport default () => String(add);` },
    "bun",
  )
  await expect(build(await createContext({ rootDir: named.root }))).rejects.toThrow(DEFAULT_IMPORT)
  const query = await wasmApp(
    {
      "app/pages/index.ts": `import init from "../x.json?init";\nexport default () => String(init);`,
      "app/x.json": "{}",
    },
    "bun",
  )
  await expect(build(await createContext({ rootDir: query.root }))).rejects.toThrow(
    `app/pages/index.ts: "../x.json?init": ?init takes .wasm files`,
  )
})

test("a .wasm that is not WebAssembly and an import module name that does not resolve fail with their messages", async () => {
  const bad = await wasmApp(
    { "app/pages/index.ts": `import { add } from "../add.wasm";\nexport default () => String(add);` },
    "bun",
    { "app/add.wasm": new TextEncoder().encode("hello") },
  )
  await expect(createContext({ rootDir: bad.root })).rejects.toThrow(
    "app/add.wasm: not a WebAssembly module (bad magic number)",
  )
  const missing = await wasmApp(
    { "app/pages/index.ts": `import { quad } from "../quad.wasm";\nexport default () => String(quad);` },
    "bun",
    { "app/quad.wasm": quadWasm("./host.js") },
  )
  await expect(build(await createContext({ rootDir: missing.root }))).rejects.toThrow(
    `HAMUR_E1450 app/quad.wasm imports "./host.js", which does not resolve from app/`,
  )
})

const WORKERS_PACKAGE: Record<string, string> = {
  "node_modules/wasm-package/package.json": JSON.stringify({
    name: "wasm-package",
    type: "module",
    exports: { workerd: "./workerd.js", default: "./default.js" },
  }),
  "node_modules/wasm-package/workerd.js": `import mod from "./add.wasm";\nexport const add = new WebAssembly.Instance(mod).exports.add;\n`,
  "node_modules/wasm-package/default.js": `export const add = () => "not the Workers entry";\n`,
}

test("a page that a cloudflare build prerenders gets a WebAssembly.Module, from ?module and from a package's default import", async () => {
  for (const workers of [1, 2]) {
    const { root } = await wasmApp(
      {
        ...WORKERS_PACKAGE,
        "app/pages/index.ts": `import { read } from "hamur/app";\nimport mod from "../add.wasm?module";\nimport { add } from "wasm-package";\nconst loadText = () => [mod instanceof WebAssembly.Module, add(1, 2)].join();\nexport const reads = { text: read(loadText) };\nexport default () => "home";`,
        "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", prerender: { routes: ["/"], workers: ${workers} } }));`,
      },
      "cloudflare",
      { "app/add.wasm": addWasm(), "node_modules/wasm-package/add.wasm": addWasm() },
    )
    await build(await createContext({ rootDir: root }))
    expect(payload(await Bun.file(join(root, ".output/public/index.html")).text()).reads.index).toEqual({
      text: "true,3",
    })
  }
}, 120_000)

test("an app file's default import of the plain form fails in a cloudflare build too", async () => {
  const { root } = await wasmApp(
    {
      "app/pages/index.ts": `import { read } from "hamur/app";\nimport add from "../add.wasm";\nconst loadAdd = () => String(add);\nexport const reads = { add: read(loadAdd) };\nexport default () => "home";`,
    },
    "cloudflare",
  )
  await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(DEFAULT_IMPORT)
}, 120_000)

if (!findWorkerd()) {
  test.skip("workerd not found; skipping (CI installs it)", () => {})
} else {
  test("a cloudflare build imports the .wasm natively: a route calling add answers 3, ?module is a WebAssembly.Module, also as a package's default import, and ?init instantiates it, on workerd", async () => {
    const app = await wasmApp(
      {
        "GET /add": `import { add } from "../../app/add.wasm";\nexport default () => String(add(1, 2));`,
        "GET /module": `import mod from "../../app/add.wasm?module";\nexport default () => String(mod instanceof WebAssembly.Module);`,
        "GET /init": `import init from "../../app/add.wasm?init";\nexport default async () => String(((await init()).exports.add as (a: number, b: number) => number)(1, 2));`,
        "GET /package": `import { add } from "wasm-package";\nexport default () => String(add(1, 2));`,
        ...WORKERS_PACKAGE,
      },
      "cloudflare",
      { "app/add.wasm": addWasm(), "node_modules/wasm-package/add.wasm": addWasm() },
    )
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    expect(await readdir(join(app.root, ".output/server/wasm"))).toEqual([ADD_NAME])
    expect(await readFile(join(app.root, ".output/server/index.mjs"), "utf8")).toContain(`"./wasm/${ADD_NAME}"`)
    const served = await serveWorkerd(app.root)
    servers.push(served)
    expect(await (await fetch(`${served.origin}/add`)).text()).toBe("3")
    expect(await (await fetch(`${served.origin}/module`)).text()).toBe("true")
    expect(await (await fetch(`${served.origin}/init`)).text()).toBe("3")
    expect(await (await fetch(`${served.origin}/package`)).text()).toBe("3")
  }, 120_000)
}
