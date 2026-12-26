import { afterEach, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { readdir, readFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext, type HamurContext } from "./context.ts"
import { workerModule } from "./query.ts"
import { devWorkerFile, rewriteWorkers, workerChunkName } from "./workers.ts"
import { createSourceMapper, type RawSourceMap } from "../shared/sourcemap.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const CLASSIC =
  "a classic worker is not supported; Hamur builds module workers, which every browser of the import-map baseline runs"
const sha = (text: string) => createHash("sha256").update(`\0${text}`).digest("hex").slice(0, 16)

const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function app(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const created = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(created)
  return created
}

test("a worker chunk is named after the SHA-256 of its text, so only a change of the text renames it", () => {
  expect(workerChunkName("postMessage(4);")).toBe(`${sha("postMessage(4);")}.js`)
  expect(workerChunkName("postMessage(4);")).toBe(workerChunkName("postMessage(4);"))
  expect(workerChunkName("postMessage(6);")).not.toBe(workerChunkName("postMessage(4);"))
})

async function rewriting(dev = false): Promise<{ hamur: HamurContext; page: string; root: string }> {
  const { root } = await app({ "app/workers/w.ts": `postMessage(1);` })
  return { hamur: await createContext({ rootDir: root, dev }), page: join(root, "app/pages/x.ts"), root }
}

test("new Worker and new SharedWorker of a literal new URL get the worker's placeholder and a module type, options spread after it", async () => {
  const { hamur, page } = await rewriting()
  const out = rewriteWorkers(
    `const a = new Worker(new URL("../workers/w.ts", import.meta.url));\nconst b = new SharedWorker(new URL(\`../workers/w.ts\`, import.meta.url), { name: "w" });`,
    page,
    false,
    hamur,
  )!
  const placeholder = /"__HAMUR_WORKER_([0-9a-f]{8})__"/.exec(out)?.[0]
  expect(placeholder).toBeDefined()
  expect(out).toBe(
    `const a = new Worker(${placeholder}, { type: "module" });\nconst b = new SharedWorker(${placeholder}, { type: "module", ...{ name: "w" } });`,
  )
})

test("in dev the constructor gets /_hamur/worker/<8 hex of the path below rootDir>.js, which names the file to build", async () => {
  const { hamur, page, root } = await rewriting(true)
  const out = rewriteWorkers(
    `new Worker(new URL("../workers/w.ts", import.meta.url), { type: "module" })`,
    page,
    false,
    hamur,
  )
  const hash = createHash("sha256").update("app/workers/w.ts").digest("hex").slice(0, 8)
  expect(out).toBe(`new Worker("/_hamur/worker/${hash}.js", { type: "module", ...{ type: "module" } })`)
  expect(devWorkerFile(hamur, hash)).toBe(join(root, "app/workers/w.ts"))
})

test("other forms are left as written: a variable, a template with a part, options that are not literals, a missing file, a string and a comment", async () => {
  const { hamur, page } = await rewriting()
  for (const code of [
    `new Worker(url)`,
    `new Worker(new URL(path, import.meta.url))`,
    "new Worker(new URL(`../workers/${name}.ts`, import.meta.url))",
    `new Worker(new URL("../workers/w.ts", import.meta.url), options)`,
    `new Worker(new URL("../workers/w.ts", import.meta.url), { name })`,
    `new Worker(new URL("../workers/w.ts", import.meta.url), { name: prefix + "w" })`,
    `new Worker(new URL("../workers/missing.ts", import.meta.url))`,
    `new Worker(new URL("../workers/w.ts", location.href))`,
    `const s = 'new Worker(new URL("../workers/w.ts", import.meta.url))'; // new Worker(new URL("../workers/w.ts", import.meta.url))`,
  ]) {
    expect(rewriteWorkers(code, page, false, hamur)).toBeUndefined()
  }
})

test('type: "classic" fails at its value with the module-worker message', async () => {
  const { hamur, page } = await rewriting()
  const code = `const w = new Worker(new URL("../workers/w.ts", import.meta.url), {\n  name: "w",\n  type: "classic",\n});`
  expect(() => rewriteWorkers(code, page, false, hamur)).toThrow(`app/pages/x.ts:3:9: HAMUR_E1452 ${CLASSIC}`)
})

const HELPER = `(globalThis as Record<string, unknown>).helperMarker = "helper-marker";\nexport const double = (n: number) => n * 2;\n`
const WORKER = `import { double } from "./helper.ts";\nonmessage = (event: MessageEvent<number>) => postMessage(double(event.data));\n`

/** Every chunk specifier of the client build of `root` and the URL of its file. */
async function builtChunks(root: string): Promise<Record<string, string>> {
  const hamur = await createContext({ rootDir: root })
  await buildClient(hamur)
  return hamur.chunkURLs!
}

async function workerFiles(root: string, urls: Record<string, string>): Promise<string[]> {
  const chunks = new Set(Object.values(urls).map((url) => url.split("/").at(-1)))
  return (await readdir(join(root, ".output/public/_hamur")))
    .filter((file) => /^[0-9a-f]{16}\.js$/.test(file) && !chunks.has(file))
    .sort()
}

async function clientText(root: string, importMap: Record<string, string>): Promise<string> {
  return (
    await Promise.all(Object.values(importMap).map((url) => readFile(join(root, ".output/public", url), "utf8")))
  ).join("\n")
}

test("the worker is one bundled file named after its text, and the client chunk holds its URL with a module type", async () => {
  const { root } = await app({
    "app/workers/helper.ts": HELPER,
    "app/workers/double.ts": WORKER,
    "app/pages/index.ts": `export const start = () => new Worker(new URL("../workers/double.ts", import.meta.url), { name: "double" });\nexport default () => typeof start;`,
  })
  const urls = await builtChunks(root)
  const [name, ...rest] = await workerFiles(root, urls)
  expect(rest).toEqual([])
  const text = await readFile(join(root, ".output/public/_hamur", name!), "utf8")
  expect(name).toBe(`${sha(text)}.js`)
  expect(text).toContain("helper-marker")
  expect(text).not.toMatch(/\bimport\s*[{*"']/)
  const client = await clientText(root, urls)
  expect(client).toContain(`"/_hamur/${name}"`)
  expect(client).toMatch(/type:\s*"module"/)
  expect(client).not.toContain("__HAMUR_WORKER_")
}, 60_000)

test("an edit of the page keeps the worker's file name, and an edit of the helper it imports changes it", async () => {
  const created = await app({
    "app/workers/helper.ts": HELPER,
    "app/workers/double.ts": WORKER,
    "app/pages/index.ts": `export const start = () => new Worker(new URL("../workers/double.ts", import.meta.url));\nexport default () => "first";`,
  })
  const names = async () => {
    await rm(join(created.root, ".output"), { recursive: true, force: true })
    const urls = await builtChunks(created.root)
    return workerFiles(created.root, urls)
  }
  const [first] = await names()
  await created.write(
    "app/pages/index.ts",
    `export const start = () => new Worker(new URL("../workers/double.ts", import.meta.url));\nexport default () => "second";`,
  )
  expect(await names()).toEqual([first!])
  await created.write("app/workers/helper.ts", HELPER.replace("n * 2", "n * 3"))
  const third = await names()
  expect(third).toHaveLength(1)
  expect(third[0]).not.toBe(first!)
}, 120_000)

test("?worker and ?sharedworker are classes over the worker URL in the client; a nested worker is built first and its URL is in the outer one", async () => {
  const { root } = await app({
    "app/workers/inner.ts": `postMessage("inner-marker");\n`,
    "app/workers/outer.ts": `const inner = new Worker(new URL("./inner.ts", import.meta.url));\ninner.onmessage = (event) => postMessage(event.data);\n`,
    "app/pages/index.ts": `import Outer from "../workers/outer.ts?worker";\nimport Shared from "../workers/inner.ts?sharedworker";\nexport const start = () => [new Outer(), new Shared()];\nexport default () => typeof start;`,
  })
  const urls = await builtChunks(root)
  const files = await workerFiles(root, urls)
  expect(files).toHaveLength(2)
  const texts = await Promise.all(files.map((file) => readFile(join(root, ".output/public/_hamur", file), "utf8")))
  const inner = files[texts.findIndex((text) => text.includes("inner-marker") && !text.includes("new Worker"))]!
  const outer = files[texts.findIndex((text) => text.includes("new Worker"))]!
  expect(texts[files.indexOf(outer)]).toContain(`"/_hamur/${inner}"`)
  const client = await clientText(root, urls)
  expect(client).toMatch(/extends Worker/)
  expect(client).toMatch(/extends SharedWorker/)
  expect(client).toContain(`"/_hamur/${outer}"`)
  expect(client).toContain(`"/_hamur/${inner}"`)
}, 60_000)

test("the source map of a worker follows the URL of a nested worker written into it", async () => {
  const { root } = await app(
    {
      "app/workers/inner.ts": `postMessage("inner-marker-${"x".repeat(200)}");\n`,
      "app/workers/outer.ts": `import Inner from "./inner.ts?worker&inline";\nnew Inner();\nconsole.log("after-marker");\nself.onmessage = () => postMessage("tail-marker");\n`,
      "app/pages/index.ts": `export const start = () => new Worker(new URL("../workers/outer.ts", import.meta.url));\nexport default () => typeof start;`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "external" } }));`,
  )
  const [file] = await workerFiles(root, await builtChunks(root))
  const path = join(root, ".output/public/_hamur", file!)
  const text = await readFile(path, "utf8")
  const before = text.slice(0, text.indexOf("console.log"))
  const map = JSON.parse(await readFile(`${path}.map`, "utf8")) as RawSourceMap
  const original = createSourceMapper(map)(before.split("\n").length, before.length - before.lastIndexOf("\n"))
  expect(original).toMatchObject({ line: 3, column: 1 })
}, 60_000)

test("shared workers preserve string names and inline constructors reuse one lazy URL", async () => {
  const { hamur, root } = await rewriting()
  class Connection {
    readonly url: string
    readonly options: object
    constructor(url: string, options: object) {
      this.url = url
      this.options = options
    }
  }
  for (const query of ["sharedworker", "sharedworker&inline", "worker&inline"]) {
    const code = workerModule(hamur, join(root, "app/workers/w.ts"), query, "client")
    let created = 0
    const Start = new Function("SharedWorker", "Worker", "URL", code.replace("export default", "return"))(
      Connection,
      Connection,
      { createObjectURL: () => `blob:${++created}` },
    ) as new (options: string | object) => Connection
    expect(created).toBe(0)
    const shared = query.startsWith("sharedworker")
    const first = new Start(shared ? "one" : { name: "one" })
    const second = new Start({ name: "two", credentials: "include" })
    expect(first.options).toEqual({ type: "module", name: "one" })
    expect(second.options).toEqual({ type: "module", name: "two", credentials: "include" })
    expect(first.url).toBe(second.url)
    expect(created).toBe(query.endsWith("&inline") ? 1 : 0)
  }
})

test("a cycle of workers fails with the chain of files", async () => {
  const { root } = await app({
    "app/workers/a.ts": `new Worker(new URL("./b.ts", import.meta.url));\n`,
    "app/workers/b.ts": `new Worker(new URL("./a.ts", import.meta.url));\n`,
    "app/pages/index.ts": `export const start = () => new Worker(new URL("../workers/a.ts", import.meta.url));\nexport default () => typeof start;`,
  })
  await expect(buildClient(await createContext({ rootDir: root }))).rejects.toThrow(
    "HAMUR_E1454 Worker cycle: app/workers/a.ts → app/workers/b.ts → app/workers/a.ts",
  )
}, 60_000)

test("a worker that imports CSS fails", async () => {
  const { root } = await app({
    "app/x.css": `.a { color: red }`,
    "app/workers/w.ts": `import "../x.css";\npostMessage(1);\n`,
    "app/pages/index.ts": `export const start = () => new Worker(new URL("../workers/w.ts", import.meta.url));\nexport default () => typeof start;`,
  })
  await expect(buildClient(await createContext({ rootDir: root }))).rejects.toThrow(
    "HAMUR_E1453 app/workers/w.ts imports app/x.css; a worker has no document to style",
  )
}, 60_000)

test("on the server new Worker is left as written and ?worker is a class whose constructor throws", async () => {
  const { root } = await app(
    {
      "app/workers/w.ts": `postMessage(1);\n`,
      "app/pages/index.ts": `import W from "../workers/w.ts?worker";\nexport const start = () => new Worker(new URL("../workers/w.ts", import.meta.url));\nexport default () => typeof W + typeof start;`,
      "GET /w": `import W from "../../app/workers/w.ts?worker";
export default () => {
  try {
    new W();
    return "constructed";
  } catch (error) {
    return String(error);
  }
};`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await build(await createContext({ rootDir: root }))
  const served = await serveOutput(root, "bun")
  servers.push(served)
  expect(await (await fetch(`${served.origin}/w`)).text()).toBe(
    "Error: app/workers/w.ts?worker runs in the browser only",
  )
  const server = (
    await Promise.all(
      (await readdir(join(root, ".output/server"), { recursive: true }))
        .filter((file) => file.endsWith(".mjs"))
        .map((file) => readFile(join(root, ".output/server", file), "utf8")),
    )
  ).join("\n")
  expect(server).not.toContain("__HAMUR_WORKER_")
  const publicDir = join(root, ".output/public/_hamur")
  const workers: string[] = []
  for (const file of (await readdir(publicDir)).filter((name) => name.endsWith(".js")))
    if ((await readFile(join(publicDir, file), "utf8")).includes("postMessage(1)")) workers.push(file)
  expect(workers.length).toBeGreaterThan(0)
  for (const file of workers) expect(server).not.toContain(`/_hamur/${file}`)
}, 120_000)

const PAGE_TWO = (imports: string, body: string) =>
  `${imports}\nexport const start = () => ${body};\nexport default () => typeof start;`

test("?worker&url is the constructor form's URL, and ?worker&inline embeds the bundled text in a Blob and writes no worker file", async () => {
  const { root } = await app({
    "app/workers/w.ts": `postMessage("w-marker");\n`,
    "app/workers/i.ts": `postMessage("inline-marker");\n`,
    "app/pages/index.ts": PAGE_TWO(
      `import url from "../workers/w.ts?worker&url";\nimport Inline from "../workers/i.ts?worker&inline";`,
      `[url, new Worker(new URL("../workers/w.ts", import.meta.url)), new Inline()]`,
    ),
  })
  const urls = await builtChunks(root)
  const files = await workerFiles(root, urls)
  expect(files).toHaveLength(1)
  const text = await readFile(join(root, ".output/public/_hamur", files[0]!), "utf8")
  expect(text).toContain("w-marker")
  const client = await clientText(root, urls)
  expect(client.split(`"/_hamur/${files[0]}"`).length).toBeGreaterThanOrEqual(3)
  expect(client).toContain("inline-marker")
  expect(client).toContain("createObjectURL")
  expect(client).not.toContain("__HAMUR_WORKER_")
}, 60_000)

test("import.meta.worker is true in the worker build and false in the client build", async () => {
  const { root } = await app({
    "app/shared.ts": `export const side = import.meta.worker ? "in-worker" : "on-page";\n`,
    "app/workers/w.ts": `import { side } from "../shared.ts";\npostMessage(side);\n`,
    "app/pages/index.ts": PAGE_TWO(
      `import { side } from "../shared.ts";`,
      `[side, new Worker(new URL("../workers/w.ts", import.meta.url))]`,
    ),
  })
  const urls = await builtChunks(root)
  const worker = await readFile(join(root, ".output/public/_hamur", (await workerFiles(root, urls))[0]!), "utf8")
  expect(worker).toContain("in-worker")
  expect(worker).not.toContain("on-page")
  const client = await clientText(root, urls)
  expect(client).toContain("on-page")
  expect(client).not.toContain("in-worker")
}, 60_000)

const GLSL = `import { resolve } from "node:path";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  build: {
    worker: {
      plugins: [
        {
          name: "glsl",
          setup(build) {
            build.onResolve({ filter: /\\.glsl$/ }, ({ path, resolveDir }) => ({ path: resolve(resolveDir, path), namespace: "glsl" }));
            build.onLoad({ filter: /.*/, namespace: "glsl" }, async ({ path }) => ({ contents: "export default " + JSON.stringify(await Bun.file(path).text()), loader: "js" }));
          },
        },
      ],
    },
  },
}));`

test("a build.worker.plugins entry loads .glsl as text in the worker only", async () => {
  const files = {
    "app/shader.glsl": `void main() { glsl-marker }`,
    "app/workers/w.ts": `import shader from "../shader.glsl";\npostMessage(shader);\n`,
    "app/pages/index.ts": PAGE_TWO("", `new Worker(new URL("../workers/w.ts", import.meta.url))`),
  }
  const { root } = await app(files, GLSL)
  const urls = await builtChunks(root)
  expect(await readFile(join(root, ".output/public/_hamur", (await workerFiles(root, urls))[0]!), "utf8")).toContain(
    "glsl-marker",
  )

  const page = await app(
    { ...files, "app/pages/index.ts": `import shader from "../shader.glsl";\nexport default () => shader;` },
    GLSL,
  )
  await expect(buildClient(await createContext({ rootDir: page.root }))).rejects.toThrow(
    '"../shader.glsl" has no loader',
  )
}, 60_000)
