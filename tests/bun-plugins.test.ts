import { afterEach, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { basename, join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import type { HamurConfig } from "../packages/hamur/src/config/types.ts"
import { addBunPlugin, defineModule } from "../packages/hamur/src/kit/index.ts"
import { createApp, type FakeApp } from "./utils/app.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const texts = async (dir: string, extension: RegExp) =>
  (
    await Promise.all(
      (await readdir(dir, { recursive: true }))
        .filter((file) => extension.test(file))
        .map((file) => readFile(join(dir, file), "utf8")),
    )
  ).join("\n")

async function bundles(files: Record<string, string>, overrides: HamurConfig) {
  const app = await createApp(files)
  apps.push(app)
  await build(await createContext({ rootDir: app.root, overrides }))
  return {
    client: await texts(join(app.root, ".output/public/_hamur"), /\.js$/),
    server: await texts(join(app.root, ".output/server"), /\.mjs$/),
  }
}

const PAGE = { "app/pages/index.ts": `import value from "virtual:answer";\nexport default () => value;\n` }

function answering(name: string, answer: string | undefined): Bun.BunPlugin {
  return {
    name,
    setup(builder) {
      if (name === "first")
        builder.onResolve({ filter: /^virtual:answer$/ }, () => ({ path: "answer", namespace: "answer" }))
      builder.onLoad({ filter: /.*/, namespace: "answer" }, () =>
        answer === undefined ? undefined : { contents: `export default ${JSON.stringify(answer)};`, loader: "js" },
      )
    },
  }
}

test("when several plugins load a module, the first answer wins and a plugin that returns undefined passes it on", async () => {
  const { client, server } = await bundles(PAGE, {
    build: {
      plugins: [answering("first", undefined), answering("second", "from-second"), answering("third", "from-third")],
    },
  })
  for (const bundle of [client, server]) {
    expect(bundle).toContain("from-second")
    expect(bundle).not.toContain("from-third")
  }
})

test("a plugin of build.plugins comes before one added with addBunPlugin", async () => {
  const module = defineModule({
    meta: { name: "late-answer" },
    setup: () => addBunPlugin(answering("late", "from-module")),
  })
  const { client, server } = await bundles(PAGE, {
    build: { plugins: [answering("first", "from-config")] },
    use: [module()],
  })
  for (const bundle of [client, server]) {
    expect(bundle).toContain("from-config")
    expect(bundle).not.toContain("from-module")
  }
})

test("an onResolve filter keeps the callback away from every other specifier", async () => {
  const asked = new Set<string>()
  const filtered: Bun.BunPlugin = {
    name: "filtered",
    setup(builder) {
      builder.onResolve({ filter: /^virtual:/ }, (args) => {
        asked.add(args.path)
        return { path: "answer", namespace: "answer" }
      })
      builder.onLoad({ filter: /.*/, namespace: "answer" }, () => ({
        contents: `export default "filtered";`,
        loader: "js",
      }))
    },
  }
  await bundles(
    {
      ...PAGE,
      "app/pages/other.ts": `import { other } from "../other.ts";\nexport default () => other;\n`,
      "app/other.ts": `export const other = 1;\n`,
    },
    { build: { plugins: [filtered] } },
  )
  expect([...asked]).toEqual(["virtual:answer"])
})

test("an onResolve without a namespace sees the imports of Hamur's virtual modules, one for files does not", async () => {
  const seen = { any: new Set<string>(), file: new Set<string>(), loaded: new Set<string>() }
  const pages = new Set<string>()
  const watching: Bun.BunPlugin = {
    name: "watching",
    setup(builder) {
      builder.onResolve({ filter: /\/pages\/index\.ts$/ }, ({ path, importer, namespace, resolveDir }) => {
        if (namespace !== "hamur-virtual") return undefined
        seen.any.add(importer)
        pages.add(Bun.resolveSync(path, resolveDir))
        return undefined
      })
      builder.onResolve({ filter: /\.ts$/, namespace: "file" }, ({ importer }) => void seen.file.add(importer))
      builder.onLoad({ filter: /.*/ }, ({ path }) => void seen.loaded.add(path))
    },
  }
  await bundles(
    {
      "app/pages/index.ts": `import { note } from "../note.ts";\nexport default () => note;\n`,
      "app/note.ts": `export const note = "x";\n`,
    },
    { build: { plugins: [watching] } },
  )
  expect(seen.any.size).toBeGreaterThan(0)
  expect([...seen.any].filter((importer) => !importer.startsWith("#hamur/"))).toEqual([])
  expect([...pages].map((page) => page.endsWith(join("app", "pages", "index.ts")))).toEqual([true])
  expect(seen.file.size).toBeGreaterThan(0)
  expect(seen.loaded.size).toBeGreaterThan(0)
  for (const paths of [seen.file, seen.loaded])
    expect([...paths].filter((path) => path.startsWith("#hamur/"))).toEqual([])
})

test("defer() holds an onLoad until Bun has loaded every other module", async () => {
  const loaded: string[] = []
  const stats: Bun.BunPlugin = {
    name: "stats",
    setup(builder) {
      builder.onLoad({ filter: /\.ts$/ }, ({ path }) => {
        loaded.push(basename(path))
        return undefined
      })
      builder.onLoad({ filter: /stats\.json$/ }, async ({ defer }) => {
        await defer()
        return { contents: JSON.stringify([...loaded].sort()), loader: "json" }
      })
    },
  }
  const { client, server } = await bundles(
    {
      "app/stats.json": "[]\n",
      "app/pages/index.ts": `import stats from "../stats.json";\nimport { a } from "../a.ts";\nexport default () => stats.join() + a;\n`,
      "app/a.ts": `import { b } from "./b.ts";\nexport const a = b;\n`,
      "app/b.ts": `import { c } from "./c.ts";\nexport const b = c;\n`,
      "app/c.ts": `export const c = "deepest";\n`,
    },
    { build: { plugins: [stats] } },
  )
  for (const bundle of [client, server]) expect(bundle).toContain('"c.ts"')
})

test("a plugin written for esbuild's four hooks runs in the client and the server build", async () => {
  const targets = new Set<string>()
  let ended = 0
  const envPlugin: Bun.BunPlugin = {
    name: "esbuild-style-env",
    setup(builder) {
      builder.onStart(() => void targets.add(String(builder.config.target)))
      builder.onResolve({ filter: /^stage$/ }, (args) => ({ path: args.path, namespace: "env-ns" }))
      builder.onLoad({ filter: /.*/, namespace: "env-ns" }, () => ({
        contents: `export default { stage: "from-env-plugin" };`,
        loader: "js",
      }))
      builder.onEnd(() => void ended++)
    },
  }
  const { client, server } = await bundles(
    { "app/pages/index.ts": `import env from "stage";\nexport default () => env.stage;\n` },
    { build: { plugins: [envPlugin] } },
  )
  for (const bundle of [client, server]) expect(bundle).toContain("from-env-plugin")
  expect([...targets].sort()).toEqual(["browser", "bun"])
  expect(ended).toBeGreaterThanOrEqual(2)
})

test("addBunPlugin with server: false runs in the client build only, and with client: false in the server build only", async () => {
  const targets = (name: string, seen: Set<string>): Bun.BunPlugin => ({
    name,
    setup: (builder) => void builder.onStart(() => void seen.add(String(builder.config.target))),
  })
  const onlyClient = new Set<string>()
  const onlyServer = new Set<string>()
  const module = defineModule({
    meta: { name: "where-they-run" },
    setup() {
      addBunPlugin(targets("only-client", onlyClient), { server: false })
      addBunPlugin(targets("only-server", onlyServer), { client: false })
    },
  })
  await bundles({ "app/pages/index.ts": `export default () => "x";\n` }, { use: [module()] })
  expect([...onlyClient]).toEqual(["browser"])
  expect([...onlyServer]).toEqual(["bun"])
})
