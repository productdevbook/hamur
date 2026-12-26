import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { getPreset } from "../presets/index.ts"
import { checkPreset } from "../presets/check.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { externalPackages, nativePackages, packageName, traceExternals } from "./trace-externals.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const TIMEOUT = 120_000

const PACKAGES = {
  "node_modules/native-ish/package.json": JSON.stringify({
    name: "native-ish",
    version: "1.2.3",
    type: "module",
    exports: { ".": "./index.js" },
    dependencies: { "native-dep": "^1.0.0" },
    optionalDependencies: { "absent-optional": "^1.0.0" },
  }),
  "node_modules/native-ish/index.js": `import dep from "native-dep";\nimport { plus } from "./plus.js";\nimport { tail } from "./vendor/tail.js";\nexport default () => "native-ish" + plus + dep + tail;\n`,
  "node_modules/native-ish/plus.js": `export const plus = "+";\n`,
  "node_modules/native-ish/vendor/tail.js": `export const tail = "!";\n`,
  "node_modules/native-ish/notes.txt": "not exported",
  "node_modules/native-dep/package.json": JSON.stringify({
    name: "native-dep",
    version: "1.0.1",
    type: "module",
    main: "index.js",
  }),
  "node_modules/native-dep/index.js": `export default "dep";\n`,
  "data/extra.txt": "extra",
  "data/skipped.md": "skipped",
}

const config = (preset: string, build: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", build: ${build} }));`
const ROUTES = { "/api/native": `import answer from "native-ish";\nexport default () => new Response(answer());` }

describe("traced externals", () => {
  let app: FakeApp
  let alone: string

  beforeAll(async () => {
    app = await createApp(
      { ...ROUTES, ...PACKAGES },
      config("bun", `{ external: ["native-ish"], traceInclude: ["data/*.txt"] }`),
    )
    await build(await createContext({ rootDir: app.root }))
    alone = await mkdtemp(join(tmpdir(), "hamur-traced-"))
    await cp(join(app.root, ".output"), join(alone, ".output"), { recursive: true })
  }, TIMEOUT)

  afterAll(async () => {
    await rm(alone, { recursive: true, force: true })
    await app?.cleanup()
  })

  test("the package without files is copied whole with its dependency, a file no export names included; the optional dependency that is absent is skipped", () => {
    const modules = join(alone, ".output/server/node_modules")
    expect(existsSync(join(modules, "native-ish/index.js"))).toBe(true)
    expect(existsSync(join(modules, "native-ish/package.json"))).toBe(true)
    expect(existsSync(join(modules, "native-ish/plus.js"))).toBe(true)
    expect(existsSync(join(modules, "native-ish/vendor/tail.js"))).toBe(true)
    expect(existsSync(join(modules, "native-ish/notes.txt"))).toBe(true)
    expect(existsSync(join(modules, "native-dep/index.js"))).toBe(true)
    expect(existsSync(join(modules, "absent-optional"))).toBe(false)
  })

  test("package.json lists the traced top-level packages", async () => {
    expect(JSON.parse(await readFile(join(alone, ".output/server/package.json"), "utf8"))).toEqual({
      type: "module",
      dependencies: { "native-ish": "1.2.3" },
    })
  })

  test("traceInclude copies its globs under the same relative path", () => {
    expect(existsSync(join(alone, ".output/server/data/extra.txt"))).toBe(true)
    expect(existsSync(join(alone, ".output/server/data/skipped.md"))).toBe(false)
  })

  test(
    "the output copied to an empty directory answers a route that uses the package on bun",
    async () => {
      const served = await serveOutput(alone, "bun")
      try {
        const response = await fetch(`${served.origin}/api/native`)
        expect([response.status, await response.text()]).toEqual([200, "native-ish+dep!"])
      } finally {
        await served.stop()
      }
    },
    TIMEOUT,
  )

  test(
    "the node preset's output copied to an empty directory answers the same route on node",
    async () => {
      await build(await createContext({ rootDir: app.root, overrides: { preset: "node" } }))
      const nodeAlone = await mkdtemp(join(tmpdir(), "hamur-traced-node-"))
      await cp(join(app.root, ".output"), join(nodeAlone, ".output"), { recursive: true })
      const served = await serveOutput(nodeAlone, "node")
      try {
        const response = await fetch(`${served.origin}/api/native`)
        expect([response.status, await response.text()]).toEqual([200, "native-ish+dep!"])
      } finally {
        await served.stop()
        await rm(nodeAlone, { recursive: true, force: true })
      }
    },
    TIMEOUT,
  )
})

describe("where it applies", () => {
  test("a browser-target preset fails on an external that is not a node: or cloudflare: module", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "x";` },
      config("cloudflare", `{ external: ["pg-native"] }`),
    )
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      'build.external "pg-native" cannot run on the cloudflare preset: it has no node_modules',
    )
    const allowed = await createApp(
      { "app/pages/index.ts": `export default () => "x";` },
      config("cloudflare", `{ external: ["node:fs", "cloudflare:workers"] }`),
    )
    await checkPreset(await createContext({ rootDir: allowed.root }), getPreset("cloudflare"))
  })

  test(
    "a build without externals writes no package.json and no node_modules",
    async () => {
      const app = await createApp({ "app/pages/index.ts": `export default () => "x";` }, config("node", `{}`))
      await build(await createContext({ rootDir: app.root }))
      expect(existsSync(join(app.root, ".output/server/package.json"))).toBe(false)
      expect(existsSync(join(app.root, ".output/server/node_modules"))).toBe(false)
    },
    TIMEOUT,
  )

  test("build.traceInclude is checked at load", async () => {
    for (const [value, message] of [
      [`"a"`, 'build.traceInclude must be an array of globs (got "a")'],
      [`["../x"]`, 'build.traceInclude "../x" must be relative to the project root and stay inside it'],
      [`["/etc/*"]`, 'build.traceInclude "/etc/*" must be relative'],
    ] as const) {
      const app = await createApp({}, config("node", `{ traceInclude: ${value} }`))
      await expect(createContext({ rootDir: app.root })).rejects.toThrow(message)
    }
  })
})

describe("the trace", () => {
  test("package names, externals and .node inputs", () => {
    expect(packageName("@scope/pkg/sub")).toBe("@scope/pkg")
    expect(packageName("pkg/sub")).toBe("pkg")
    expect(externalPackages(["pg-native", "node:fs", "bun:sqlite", "x/*", "@a/b/c"])).toEqual(["pg-native", "@a/b"])
    const input = (...paths: string[]) => ({
      bytes: 1,
      imports: paths.map((path) => ({ path, kind: "require-call" as const })),
    })
    const metafile = {
      inputs: {
        "/app/server.ts": input(
          "/app/node_modules/.pnpm/a@1/node_modules/a/build/a.node",
          "/app/node_modules/@s/b/b.node",
          "/app/node_modules/c/index.js",
        ),
        "/app/node_modules/d/d.node": input(),
      },
      outputs: {},
    }
    expect(nativePackages(metafile)).toEqual(["@s/b", "a", "d"])
    expect(nativePackages(undefined)).toEqual([])
  })

  test("a package without exports and files is copied whole, minus node_modules and a link that leaves it", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-trace-"))
    const outside = await mkdtemp(join(tmpdir(), "hamur-outside-"))
    try {
      await mkdir(join(root, "node_modules/whole/lib"), { recursive: true })
      await mkdir(join(root, "node_modules/whole/node_modules/nested"), { recursive: true })
      await writeFile(
        join(root, "node_modules/whole/package.json"),
        JSON.stringify({ name: "whole", version: "2.0.0" }),
      )
      await writeFile(join(root, "node_modules/whole/lib/a.js"), "a")
      await writeFile(join(root, "node_modules/whole/node_modules/nested/x.js"), "x")
      await writeFile(join(outside, "private.txt"), "private")
      await symlink(join(outside, "private.txt"), join(root, "node_modules/whole/leak.txt"))
      await traceExternals(root, join(root, "out"), ["whole"], [])
      expect(existsSync(join(root, "out/node_modules/whole/lib/a.js"))).toBe(true)
      expect(existsSync(join(root, "out/node_modules/whole/node_modules"))).toBe(false)
      expect(existsSync(join(root, "out/node_modules/whole/leak.txt"))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  test("a `files` entry that ends in a slash keeps its directory, and a file that files does not name is left out", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-trace-"))
    try {
      await mkdir(join(root, "node_modules/split/cjs"), { recursive: true })
      await writeFile(
        join(root, "node_modules/split/package.json"),
        JSON.stringify({
          name: "split",
          version: "1.0.0",
          files: ["index.js", "cjs/"],
          exports: { ".": "./index.js" },
        }),
      )
      await writeFile(join(root, "node_modules/split/index.js"), `module.exports = require("./cjs/split.js")`)
      await writeFile(join(root, "node_modules/split/cjs/split.js"), "module.exports = 1")
      await writeFile(join(root, "node_modules/split/secret.txt"), "not in files")
      await traceExternals(root, join(root, "out"), ["split"], [])
      expect(existsSync(join(root, "out/node_modules/split/cjs/split.js"))).toBe(true)
      expect(existsSync(join(root, "out/node_modules/split/secret.txt"))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test("a dependency of a dependency under an isolated install is found from the package that depends on it, with its own dependencies", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-trace-"))
    const write = (file: string, content: string) =>
      mkdir(join(root, file, ".."), { recursive: true }).then(() => writeFile(join(root, file), content))
    const store = (name: string, version: string) =>
      `node_modules/.bun/${name.replace("/", "+")}@${version}/node_modules`
    const link = async (target: string, path: string) => {
      await mkdir(join(root, path, ".."), { recursive: true })
      await symlink(join(root, target), join(root, path))
    }
    try {
      await write("package.json", JSON.stringify({ name: "app", dependencies: { "@db/client": "1.0.0" } }))
      await write(
        `${store("@db/client", "1.0.0")}/@db/client/package.json`,
        JSON.stringify({ name: "@db/client", version: "1.0.0", dependencies: { engine: "2.0.0" } }),
      )
      await write(
        `${store("engine", "2.0.0")}/engine/package.json`,
        JSON.stringify({ name: "engine", version: "2.0.0", optionalDependencies: { "engine-linux": "2.0.0" } }),
      )
      await write(`${store("engine", "2.0.0")}/engine/index.js`, "module.exports = 1")
      await write(
        `${store("engine-linux", "2.0.0")}/engine-linux/package.json`,
        JSON.stringify({ name: "engine-linux", version: "2.0.0" }),
      )
      await link(`${store("@db/client", "1.0.0")}/@db/client`, "node_modules/@db/client")
      await link(`${store("engine", "2.0.0")}/engine`, `${store("@db/client", "1.0.0")}/engine`)
      await link(`${store("engine-linux", "2.0.0")}/engine-linux`, `${store("engine", "2.0.0")}/engine-linux`)
      await traceExternals(root, join(root, "out"), ["engine"], [])
      expect(existsSync(join(root, "out/node_modules/engine/index.js"))).toBe(true)
      expect(existsSync(join(root, "out/node_modules/engine-linux/package.json"))).toBe(true)
      expect(JSON.parse(await readFile(join(root, "out/package.json"), "utf8"))).toEqual({
        type: "module",
        dependencies: { engine: "2.0.0" },
      })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  const installed = async (packages: Record<string, Record<string, unknown>>) => {
    const root = await mkdtemp(join(tmpdir(), "hamur-trace-"))
    for (const [dir, manifest] of Object.entries(packages)) {
      await mkdir(join(root, dir), { recursive: true })
      await writeFile(join(root, dir, "package.json"), JSON.stringify(manifest))
    }
    return root
  }
  const versionAt = async (root: string, dir: string) =>
    (JSON.parse(await readFile(join(root, "out/node_modules", dir, "package.json"), "utf8")) as { version: string })
      .version

  test("a named package takes the top place before another one's copy of it", async () => {
    const root = await installed({
      "node_modules/a": { name: "a", version: "1.0.0", dependencies: { b: "2" } },
      "node_modules/a/node_modules/b": { name: "b", version: "2.0.0" },
      "node_modules/b": { name: "b", version: "1.0.0" },
    })
    try {
      await traceExternals(root, join(root, "out"), ["a", "b"], [])
      expect(await versionAt(root, "b")).toBe("1.0.0")
      expect(await versionAt(root, "a/node_modules/b")).toBe("2.0.0")
      expect(JSON.parse(await readFile(join(root, "out/package.json"), "utf8"))).toEqual({
        type: "module",
        dependencies: { a: "1.0.0", b: "1.0.0" },
      })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test("peer dependencies are traced from the package that declares them, an optional one only when installed", async () => {
    const root = await installed({
      "node_modules/host": {
        name: "host",
        version: "1.0.0",
        peerDependencies: { needed: "2", "extra-there": "1", "extra-gone": "1" },
        peerDependenciesMeta: { "extra-there": { optional: true }, "extra-gone": { optional: true } },
      },
      "node_modules/host/node_modules/needed": { name: "needed", version: "2.0.0" },
      "node_modules/needed": { name: "needed", version: "1.0.0" },
      "node_modules/extra-there": { name: "extra-there", version: "1.0.0" },
    })
    try {
      await traceExternals(root, join(root, "out"), ["host"], [])
      expect(await versionAt(root, "needed")).toBe("2.0.0")
      expect(await versionAt(root, "extra-there")).toBe("1.0.0")
      expect(existsSync(join(root, "out/node_modules/extra-gone"))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test("a dependency in a different version is nested below the package that needs it, and scoped packages are copied", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-trace-"))
    const write = (file: string, content: string) =>
      mkdir(join(root, file, ".."), { recursive: true }).then(() => writeFile(join(root, file), content))
    try {
      await write(
        "node_modules/@s/top/package.json",
        JSON.stringify({ name: "@s/top", version: "1.0.0", dependencies: { shared: "1", other: "1" } }),
      )
      await write("node_modules/shared/package.json", JSON.stringify({ name: "shared", version: "1.0.0" }))
      await write(
        "node_modules/other/package.json",
        JSON.stringify({ name: "other", version: "1.0.0", dependencies: { shared: "2" } }),
      )
      await write(
        "node_modules/other/node_modules/shared/package.json",
        JSON.stringify({ name: "shared", version: "2.0.0" }),
      )
      await traceExternals(root, join(root, "out"), ["@s/top"], [])
      const version = async (file: string) =>
        (JSON.parse(await readFile(join(root, file), "utf8")) as { version: string }).version
      expect(await version("out/node_modules/shared/package.json")).toBe("1.0.0")
      expect(await version("out/node_modules/other/node_modules/shared/package.json")).toBe("2.0.0")
      expect(existsSync(join(root, "out/node_modules/@s/top/package.json"))).toBe(true)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
