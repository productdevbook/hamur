import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { previewOptions, rebaseImportMeta, release, run } from "./release.ts"
import { isUiFolder } from "./lib/source.ts"
import { slashPath } from "../packages/hamur/src/shared/slash-path.ts"
import { MIN_BUN } from "../packages/hamur/src/shared/runtimes.ts"

const repo = resolve(import.meta.dir, "..")
const version = "9.8.7"
let copy = ""
let publishDirs: string[] = []
let docs = ""
const registryBefore = process.env.npm_config_registry
const registry = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response("not found", { status: 404 }) })

beforeAll(async () => {
  process.env.npm_config_registry = registry.url.href
  copy = mkdtempSync(join(tmpdir(), "hamur-release-"))
  const keep = (source: string) =>
    !["node_modules", "dist", "dist-publish"].includes(basename(source)) && !isUiFolder(source)
  for (const name of readdirSync(repo)) {
    if (["package.json", "LICENSE", "tsconfig", "tsconfig.json"].includes(name))
      cpSync(join(repo, name), join(copy, name), { recursive: true })
  }
  cpSync(join(repo, "packages"), join(copy, "packages"), { recursive: true, filter: keep })
  cpSync(join(repo, "plugins"), join(copy, "plugins"), { recursive: true })
  symlinkSync(join(repo, "node_modules"), join(copy, "node_modules"))
  for (const name of readdirSync(join(repo, "packages"))) {
    const modules = join(repo, "packages", name, "node_modules")
    if (!isUiFolder(join(repo, "packages", name)) && existsSync(modules))
      symlinkSync(modules, join(copy, "packages", name, "node_modules"))
  }
  docs = mkdtempSync(join(tmpdir(), "hamur-release-docs-"))
  for (const [file, text] of Object.entries({
    "getting-started.md": "# Getting started\n",
    "index.md": "# Hamur\n",
    "agents/hamur.md": "# Hamur for coding agents\n",
    "errors/E0001.md": "# E0001\n",
    "index.html": "<p>x</p>",
    "llms.txt": "# Hamur\n",
  })) {
    mkdirSync(dirname(join(docs, file)), { recursive: true })
    writeFileSync(join(docs, file), text)
  }
  publishDirs = await release({ root: copy, version, skipGit: true, skipChecks: true, docs })
}, 300_000)

afterAll(async () => {
  if (registryBefore === undefined) delete process.env.npm_config_registry
  else process.env.npm_config_registry = registryBefore
  await registry.stop(true)
  if (copy) rmSync(copy, { recursive: true, force: true })
  if (docs) rmSync(docs, { recursive: true, force: true })
})

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (value && typeof value === "object") return Object.values(value).flatMap(strings)
  return []
}

function manifest(name: string): Record<string, any> {
  const dir = publishDirs.find((path) => basename(path) === name)!
  return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
}

test("every export and bin of the published hamur points at a file that exists", () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const pkg = manifest("hamur")
  expect(pkg.version).toBe(version)
  const targets = [...strings(pkg.exports), ...strings(pkg.bin)]
  expect(targets.length).toBeGreaterThan(10)
  for (const target of targets) expect(existsSync(join(dir, target)), target).toBe(true)
  expect(pkg.bin).toEqual({ hamur: "./bin/hamur.ts" })
})

test("Bun and an app's build resolve a published script to its source, Node to the bundle in dist", () => {
  for (const dir of publishDirs) {
    const name = basename(dir)
    for (const [key, value] of Object.entries((manifest(name).exports ?? {}) as Record<string, unknown>)) {
      if (typeof value === "string") continue
      const { types, node, ...source } = value as Record<string, string>
      expect(types, `${name} ${key}`).toStartWith("./dist/types/")
      expect(node, `${name} ${key}`).toStartWith("./dist/")
      expect(Object.keys(source), `${name} ${key}`).toEqual(["bun", "hamur-source", "default"])
      expect(new Set(Object.values(source)).size, `${name} ${key}`).toBe(1)
      expect(source.default, `${name} ${key}`).toMatch(/^\.\/src\/.+\.tsx?$/)
      expect(existsSync(join(dir, source.default!)), `${name} ${key}`).toBe(true)
    }
  }
})

test("hamur exports no diagnostics path, and a package its own table alone", () => {
  for (const dir of publishDirs) {
    const name = basename(dir)
    const keys = Object.keys((manifest(name).exports ?? {}) as Record<string, unknown>)
    const table = existsSync(join(dir, "src/diagnostics.ts")) ? ["./diagnostics"] : []
    expect(
      keys.filter((key) => key.startsWith("./diagnostics")),
      name,
    ).toEqual(table)
  }
})

test("a text module that a published declaration names has its declaration", () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const types = join(dir, "dist/types")
  const missing: string[] = []
  for (const name of readdirSync(types, { recursive: true }) as string[]) {
    if (!name.endsWith(".d.ts")) continue
    const text = readFileSync(join(types, name), "utf8")
    for (const [, path] of text.matchAll(/from "(\.[^"]*\/HAMUR_[EW]\d{4})(?:\.ts)?"/g)) {
      if (!existsSync(resolve(types, dirname(name), `${path}.d.ts`))) missing.push(`${name} ${path}`)
    }
  }
  expect(missing).toEqual([])
})

test("every relative import of a published source file names a file the package holds", () => {
  const missing: string[] = []
  for (const dir of publishDirs) {
    const src = join(dir, "src")
    if (!existsSync(src)) continue
    for (const name of (readdirSync(src, { recursive: true }) as string[]).map(slashPath)) {
      if (!/\.tsx?$/.test(name) || name.endsWith(".d.ts") || name.startsWith("adapters/test/")) continue
      const transpiler = new Bun.Transpiler({ loader: name.endsWith("x") ? "tsx" : "ts" })
      for (const { path } of transpiler.scanImports(readFileSync(join(src, name), "utf8"))) {
        if (path.startsWith(".") && !existsSync(resolve(src, dirname(name), path)))
          missing.push(`${basename(dir)}/src/${name} ${path}`)
      }
    }
  }
  expect(missing).toEqual([])
})

test("a Vue or Svelte component that a published declaration imports is next to it", () => {
  const imported: string[] = []
  for (const dir of publishDirs) {
    const types = join(dir, "dist/types")
    if (!existsSync(types)) continue
    for (const name of readdirSync(types, { recursive: true }) as string[]) {
      if (!name.endsWith(".d.ts")) continue
      for (const [, path] of readFileSync(join(types, name), "utf8").matchAll(/from "(\.[^"]+\.(?:vue|svelte))"/g)) {
        const file = join(types, dirname(name), path!)
        expect(existsSync(file), file).toBe(true)
        imported.push(basename(file))
      }
    }
  }
  expect(imported).toContain("Await.vue")
  expect(imported).toContain("Await.svelte")
})

test("the published hamur keeps src/test, the scripts hamur/test spawns, and an adapter drops its test scripts", () => {
  const dir = (name: string) => publishDirs.find((path) => basename(path) === name)!
  for (const file of ["src/test/child.ts", "src/test/serve.mjs", "src/test/setup.ts"])
    expect(existsSync(join(dir("hamur"), file)), file).toBe(true)
  expect(existsSync(join(dir("hamur"), "src/test/setup.test.ts"))).toBe(false)
  expect(existsSync(join(dir("adapter-preact"), "src/test"))).toBe(false)
})

test.each([
  ["documents", "document-components"],
  ["server-html", "server-html"],
])("the published hamur exports hamur/adapter/%s, its source and its Node build", (entry, source) => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const target = manifest("hamur").exports[`./adapter/${entry}`] as Record<string, string>
  expect(target.default).toBe(`./src/app/${source}.ts`)
  for (const file of Object.values(target)) expect(existsSync(join(dir, file)), file).toBe(true)
})

test("the published hamur exports transitions.css as a file that exists and holds the presets", () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const target = manifest("hamur").exports["./transitions.css"]
  expect(typeof target).toBe("string")
  expect(existsSync(join(dir, target)), target).toBe(true)
  const css = readFileSync(join(dir, target), "utf8")
  expect(css).toContain("::view-transition-old(root)")
  expect(css).toContain(".fade-enter-active")
  expect(css).toContain(".slide-leave-to")
})

test("the published hamur has no runtime export but still ships the runtime files built", () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  expect(Object.keys(manifest("hamur").exports).filter((key) => key.startsWith("./runtime"))).toEqual([])
  const built = readdirSync(join(dir, "dist/src/runtime"))
    .filter((file) => file.endsWith(".js"))
    .sort()
  expect(built).toEqual(
    [
      "asset-base",
      "build-id",
      "chunk-closure",
      "chunk-table",
      "client-bundle",
      "client",
      "config",
      "cookie",
      "csp",
      "deferred",
      "define-islands",
      "dev-console",
      "document",
      "dynamic",
      "early-import",
      "env",
      "error-page",
      "form-restore",
      "function-input",
      "function-route",
      "function",
      "handler",
      "hot-updates",
      "island-app",
      "island-chunk-graph",
      "island-hot",
      "island-idle",
      "island-interaction",
      "island-media",
      "island-time",
      "island-visible",
      "islands-start",
      "islands",
      "module-code",
      "overlay",
      "prehydrate",
      "preload",
      "public-path",
      "refresh",
      "register-sw",
      "rule-request",
      "scroll-restore",
      "server-components",
      "server-islands",
      "server-root",
      "shells",
      "skew",
      "ssr-mode",
      "start-trigger",
      "swap-host",
      "swap-prefetch",
      "swap",
    ].map((name) => `${name}.js`),
  )
  expect(readdirSync(join(dir, "src/runtime"))).toContain("handler.ts")
})

test("the published React adapter keeps its #renderer imports map, every target shipped", () => {
  const dir = publishDirs.find((path) => basename(path) === "adapter-react")!
  const imports = manifest("adapter-react").imports
  expect(imports["#renderer"]).toEqual(
    JSON.parse(readFileSync(join(repo, "packages/adapter-react/package.json"), "utf8")).imports["#renderer"],
  )
  const targets = strings(imports)
  expect(targets.length).toBeGreaterThan(0)
  for (const target of targets) expect(existsSync(join(dir, target)), target).toBe(true)
  const server = join(dir, manifest("adapter-react").exports["./runtime/server"].node)
  const entry = readFileSync(server, "utf8")
  const chunks = [...entry.matchAll(/"(\.\.?\/[^"]+\.js)"/g)].map(([, path]) =>
    readFileSync(join(dirname(server), path!), "utf8"),
  )
  expect([entry, ...chunks].join("\n")).toContain('"#renderer"')
})

test("the published Angular adapter ships its components partial-compiled, for the app's linker", () => {
  const dir = publishDirs.find((path) => basename(path) === "adapter-angular")!
  const dist = (readdirSync(join(dir, "dist"), { recursive: true }) as string[])
    .filter((name) => name.endsWith(".js"))
    .map((name) => readFileSync(join(dir, "dist", name), "utf8"))
    .join("\n")
  expect(dist).toContain("ɵɵngDeclareComponent")
  expect(dist).not.toMatch(/ɵcmp\s*[=:]\s*(?:\/\*[^*]*\*\/\s*)?[\w$.]*ɵɵdefineComponent\(/)
  expect(dist).not.toContain("@Component(")
})

test("an Angular app's build and compiler read partial-compiled components and their declarations", () => {
  for (const [name, file, kind] of [
    ["adapter-angular", "link", "Directive"],
    ["adapter-angular", "outlet", "Component"],
    ["icon", "adapters/angular-icon", "Component"],
    ["i18n", "adapters/angular", "Pipe"],
  ] as const) {
    const dir = publishDirs.find((path) => basename(path) === name)!
    const source = readFileSync(join(dir, `src/${file}.ts`), "utf8")
    expect(source, `${name} ${file}`).toContain(`ɵɵngDeclare${kind}(`)
    expect(source, `${name} ${file}`).not.toMatch(/^@(?:Component|Directive|Pipe|Injectable)\(/m)
    const types = readFileSync(join(dir, `dist/types/src/${file}.d.ts`), "utf8")
    expect(types, `${name} ${file}`).toContain(`ɵɵ${kind}Declaration<`)
    expect(types, `${name} ${file}`).not.toMatch(/["'][^"']*(?:packages|\.\.\/hamur)\/[^"']*["']/)
  }
})

test("the published image, icon, i18n and auth ship their Angular entries partial-compiled, for the app's linker", () => {
  for (const [name, declared] of [
    ["image", ["ɵɵngDeclareDirective", "ɵɵngDeclareComponent"]],
    ["icon", ["ɵɵngDeclareComponent"]],
    ["i18n", ["ɵɵngDeclarePipe"]],
    ["auth", ["ɵɵngDeclareComponent"]],
  ] as const) {
    const dir = publishDirs.find((path) => basename(path) === name)!
    const dist = (readdirSync(join(dir, "dist"), { recursive: true }) as string[])
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(dir, "dist", file), "utf8"))
      .join("\n")
      .replaceAll("\\u{275}", "ɵ")
    for (const call of declared) expect(dist, `${name} ${call}`).toContain(call)
    expect(dist, name).not.toMatch(
      /ɵ(?:cmp|dir|pipe)\s*[=:]\s*(?:\/\*[^*]*\*\/\s*)?[\w$.]*ɵɵdefine(?:Component|Directive|Pipe)\(/,
    )
    expect(dist, name).not.toContain("@Component(")
    expect(dist, name).not.toContain("@Directive(")
    expect(dist, name).not.toContain("@Pipe(")
  }
})

test("the bundle of the published hamur reads NODE_ENV at run time", () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const files = (readdirSync(join(dir, "dist"), { recursive: true }) as string[]).filter(
    (file) => file.endsWith(".js") && !file.startsWith("types"),
  )
  const texts = files.map((file) => readFileSync(join(dir, "dist", file), "utf8"))
  expect(texts.some((text) => text.includes("process.env.NODE_ENV"))).toBe(true)
  for (const [i, text] of texts.entries())
    expect(/"(?:development|production|test)" [!=]== "(?:development|production|test)"/.test(text), files[i]).toBe(
      false,
    )
})

test("rebaseImportMeta points import.meta.dir and .url in code at the source file and leaves them alone in strings and template text", () => {
  const source = [
    "const here = import.meta.dir;",
    'const url = new URL("./x", import.meta.url);',
    "const dirname = import.meta.dirname;",
    'const generated = `const publicDir = new URL("../public/", import.meta.url);`;',
    "const line = 'readFileSync(new URL(\"./public-assets.json\", import.meta.url))';",
    'const mixed = `from ${q(join(import.meta.dir, "../server/assets.ts"))}; import.meta.url`;',
    "// import.meta.url in a comment",
  ].join("\n")
  expect(rebaseImportMeta(source, "src/build/modules.ts").split("\n")).toEqual([
    'const here = (import.meta.dir + "/__HAMUR_ROOT__/src/build");',
    'const url = new URL("./x", new URL("__HAMUR_ROOT__/src/build/modules.ts", import.meta.url).href);',
    "const dirname = import.meta.dirname;",
    'const generated = `const publicDir = new URL("../public/", import.meta.url);`;',
    "const line = 'readFileSync(new URL(\"./public-assets.json\", import.meta.url))';",
    'const mixed = `from ${q(join((import.meta.dir + "/__HAMUR_ROOT__/src/build"), "../server/assets.ts"))}; import.meta.url`;',
    "// import.meta.url in a comment",
  ])
})

test("the published hamur generates server entries that read the public files next to the app's own server bundle", () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const files = (readdirSync(join(dir, "dist"), { recursive: true }) as string[]).filter(
    (file) => file.endsWith(".js") && !file.startsWith("types"),
  )
  const texts = files.map((file) => readFileSync(join(dir, "dist", file), "utf8"))
  expect(texts.some((text) => /new URL\(\\?"\.\.\/public\/\\?", import\.meta\.url\)/.test(text))).toBe(true)
  expect(texts.some((text) => /new URL\(\\?"\.\/public-assets\.json\\?", import\.meta\.url\)/.test(text))).toBe(true)
})

test("published packages have no dependencies, no devDependencies and an exact peer range on hamur", () => {
  for (const name of ["hamur", "adapter-html"]) {
    const pkg = manifest(name)
    expect(pkg.dependencies).toEqual({})
    expect(pkg.devDependencies).toBeUndefined()
  }
  expect(manifest("adapter-html").peerDependencies.hamur).toBe(version)
})

test("every published package says in engines the Bun it needs", () => {
  for (const dir of publishDirs) expect(manifest(basename(dir)).engines, basename(dir)).toEqual({ bun: `>=${MIN_BUN}` })
})

test("a published module keeps its adapter and library peers optional", () => {
  const source = JSON.parse(readFileSync(join(repo, "packages/auth/package.json"), "utf8"))
  expect(source.peerDependenciesMeta["@hamur/adapter-vue"]).toEqual({ optional: true })
  expect(manifest("auth").peerDependenciesMeta).toEqual(source.peerDependenciesMeta)
})

test("a published package keeps the sideEffects of its source, so an html island that imports defineIsland bundles no app module", () => {
  const source = JSON.parse(readFileSync(join(repo, "packages/adapter-html/package.json"), "utf8"))
  expect(source.sideEffects).toEqual(["./src/runtime/hydration-dev.ts"])
  expect(manifest("adapter-html").sideEffects).toEqual(source.sideEffects)
})

test("every published package names productdevbook/hamur and its own folder, the one npm checks a provenance against", () => {
  expect(publishDirs.length).toBeGreaterThan(0)
  for (const dir of publishDirs) {
    const name = basename(dir)
    expect(manifest(name).repository, name).toEqual({
      type: "git",
      url: "git+https://github.com/productdevbook/hamur.git",
      directory: `packages/${name}`,
    })
  }
})

test("every package is released at hamur's version and pins each first-party peer to it; a library peer keeps the range of its source", () => {
  for (const dir of publishDirs) {
    const name = basename(dir)
    const pkg = manifest(name)
    expect(pkg.version, name).toBe(version)
    const source = JSON.parse(readFileSync(join(repo, "packages", name, "package.json"), "utf8"))
    for (const [peer, range] of Object.entries((source.peerDependencies ?? {}) as Record<string, string>))
      expect(pkg.peerDependencies[peer], `${name} ${peer}`).toBe(range.startsWith("workspace:") ? version : range)
  }
  expect(manifest("auth").peerDependencies["@hamur/adapter-react"]).toBe(version)
  expect(manifest("fumadocs").peerDependencies["@hamur/adapter-react"]).toBe(version)
  expect(manifest("adapter-react").peerDependencies.react).toBe(
    JSON.parse(readFileSync(join(repo, "packages/adapter-react/package.json"), "utf8")).peerDependencies.react,
  )
})

async function packedFiles(dir: string): Promise<Set<string>> {
  const proc = Bun.spawn(["npm", "pack", "--dry-run", "--json", "--ignore-scripts"], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`npm pack --dry-run in ${dir} exited with ${code}\n${err}`)
  return packedPaths(out)
}

function packedPaths(out: string): Set<string> {
  type Package = { files: { path: string }[] }
  // npm 12 keys the result by package. Earlier versions return an array.
  const packages = JSON.parse(out) as Package[] | Record<string, Package>
  const [packed] = Object.values(packages)
  return new Set(packed!.files.map((entry) => entry.path))
}

test("reads npm pack file lists from both an array and a package-keyed object", () => {
  const pkg = { files: [{ path: "package.json" }, { path: "dist/index.js" }] }
  const paths = new Set(["package.json", "dist/index.js"])
  expect(packedPaths(JSON.stringify([pkg]))).toEqual(paths)
  expect(packedPaths(JSON.stringify({ hamur: pkg }))).toEqual(paths)
})

function manifestTargets(pkg: Record<string, unknown>): string[] {
  const targets: string[] = []
  const walk = (value: unknown) => {
    if (typeof value === "string") targets.push(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === "object") Object.values(value).forEach(walk)
  }
  walk(pkg.exports)
  walk(pkg.bin)
  walk(pkg.main)
  walk(pkg.types)
  return targets
    .filter((target) => !target.includes("*") && !target.startsWith("/") && !target.startsWith("../"))
    .map((target) => target.replace(/^\.\//, ""))
}

test("@hamur/starters packs every starter's manifest and starter.json, and each starter's first-party ranges become the exact version", async () => {
  const pkg = manifest("starters")
  expect(pkg.dependencies).toEqual({})
  const dir = publishDirs.find((path) => basename(path) === "starters")!
  const app = JSON.parse(readFileSync(join(dir, "blog/react/package.json"), "utf8"))
  expect(app.name).toBe("{{name}}")
  expect(app.dependencies.hamur).toBe(version)
  expect(app.dependencies["@hamur/content"]).toBe(version)
  expect(app.dependencies["@hamur/adapter-react"]).toBe(version)
  expect(app.dependencies.react).toBe("^19.3.1")
  expect(existsSync(join(dir, "blog/starter.json"))).toBe(true)
  const packed = await packedFiles(dir)
  const starters = readdirSync(dir).filter((name) => existsSync(join(dir, name, "starter.json")))
  expect(starters).toEqual(expect.arrayContaining(["blog", "cms"]))
  for (const name of starters) {
    expect(packed.has(`${name}/starter.json`), `${name}/starter.json`).toBe(true)
    const { libraries } = JSON.parse(readFileSync(join(dir, name, "starter.json"), "utf8")) as { libraries: string[] }
    expect(libraries.length, name).toBeGreaterThan(0)
    for (const library of libraries)
      expect(packed.has(`${name}/${library}/package.json`), `${name}/${library}/package.json`).toBe(true)
  }
}, 60_000)

test("the published cms ships its migrations folder and lists it in files", () => {
  const dir = publishDirs.find((path) => basename(path) === "cms")!
  for (const dialect of ["sqlite", "postgres", "mysql"])
    expect(existsSync(join(dir, "migrations", dialect, "0001_tenants.sql")), dialect).toBe(true)
  expect(manifest("cms").files).toContain("migrations")
})

test("every published package has a README and it is copied into dist-publish", () => {
  const names = readdirSync(join(repo, "packages")).filter(
    (name) => !isUiFolder(join(repo, "packages", name)) && existsSync(join(repo, "packages", name, "package.json")),
  )
  expect(names).toContain("adapter-html")
  expect(publishDirs.map((dir) => basename(dir)).sort()).toEqual([...names].sort())
  for (const name of names) {
    const source = readFileSync(join(repo, "packages", name, "README.md"), "utf8")
    expect(source, name).toContain("## Install")
    expect(source, name).toContain("## Docs")
    expect(readFileSync(join(copy, "dist-publish", name, "README.md"), "utf8"), name).toBe(source)
  }
})

test("every export of every published package has its declaration file", () => {
  for (const dir of publishDirs) {
    const exportsMap = manifest(basename(dir)).exports as Record<string, string | { types?: string }>
    for (const [key, value] of Object.entries(exportsMap)) {
      const types = typeof value === "string" || key.endsWith("/*") ? undefined : value.types
      if (types) expect(existsSync(join(dir, types)), `${basename(dir)} ${key}`).toBe(true)
    }
  }
})

test("an app on the published mail and auth typechecks a mail template and an augmented User, each package's types read once", async () => {
  const app = mkdtempSync(join(tmpdir(), "hamur-published-types-"))
  try {
    for (const [name, dir] of [
      ["hamur", "hamur"],
      ["@hamur/adapter-html", "adapter-html"],
      ["@hamur/auth", "auth"],
      ["@hamur/mail", "mail"],
    ] as const)
      cpSync(
        publishDirs.find((path) => basename(path) === dir)!,
        join(app, "node_modules", name),
        { recursive: true },
      )
    mkdirSync(join(app, "node_modules/@types"), { recursive: true })
    symlinkSync(join(repo, "node_modules/@types/bun"), join(app, "node_modules/@types/bun"))
    symlinkSync(join(repo, "node_modules/typescript"), join(app, "node_modules/typescript"))
    for (const [file, text] of Object.entries({
      "package.json": JSON.stringify({ name: "published-types", private: true, type: "module" }),
      "tsconfig.json": JSON.stringify({
        extends: "./.hamur/tsconfig.json",
        files: [],
        include: [],
        references: ["app", "server", "shared", "node"].map((name) => ({ path: `./.hamur/tsconfig.${name}.json` })),
      }),
      "hamur.config.ts": `import auth from "@hamur/auth"
import mail from "@hamur/mail"

import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [auth(), mail({ from: "app@example.com" })],
  site: { url: "https://example.com" },
}))
`,
      "app/pages/index.ts": `export default function Home(): string {\n  return "<h1>Home</h1>"\n}\n`,
      "app/mail/Welcome.ts": `export default function Welcome(props: { name: string }): string {\n  return \`<p>Hi \${props.name}</p>\`\n}\n`,
      "shared/auth.d.ts": `declare module "@hamur/auth" {\n  interface User {\n    name: string\n  }\n}\n\nexport {}\n`,
      "server/index.ts": `export { welcome } from "./welcome.ts"\n`,
      "server/welcome.ts": `import type { User } from "@hamur/auth"
import { sendMail } from "@hamur/mail/server"
import { defineHandler } from "hamur/server"

const user: User = { name: "Ada" }

export const welcome = defineHandler({
  route: "/api/welcome",
  method: "POST",
  handler: () =>
    sendMail({ to: "ada@example.com", subject: "Hi", template: "Welcome", props: { name: user.name } }),
})
`,
    })) {
      mkdirSync(dirname(join(app, file)), { recursive: true })
      writeFileSync(join(app, file), text)
    }
    const checked = Bun.spawn([process.execPath, join(app, "node_modules/hamur/bin/hamur.ts"), "typecheck", app], {
      cwd: app,
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(checked.stdout).text(),
      new Response(checked.stderr).text(),
      checked.exited,
    ])
    expect(`${out}${err}`).not.toContain("error TS")
    expect(code, `${out}${err}`).toBe(0)
    const tasks = readFileSync(join(app, ".hamur/types/tasks.d.ts"), "utf8")
    expect(tasks).toContain(`import("../../node_modules/@hamur/mail/dist/types/src/server/task")`)
  } finally {
    rmSync(app, { recursive: true, force: true })
  }
}, 120_000)

test("the source package.json of every package gets hamur's version and keeps workspace:*", () => {
  const read = (name: string) => JSON.parse(readFileSync(join(copy, "packages", name, "package.json"), "utf8"))
  for (const name of ["adapter-html", "auth", "fumadocs", "create-hamur"])
    expect(read(name).version, name).toBe(version)
  expect(read("adapter-html").peerDependencies.hamur).toBe("workspace:*")
  expect(read("fumadocs").peerDependencies["@hamur/adapter-react"]).toBe("workspace:*")
})

test("templateVersions of the published hamur names every first-party package at the exact version of the release", () => {
  const templates = manifest("hamur").hamur.templateVersions as Record<string, string>
  const firstParty = publishDirs.map((dir) => manifest(basename(dir)).name).filter((name) => name !== "create-hamur")
  expect(firstParty.length).toBeGreaterThan(20)
  for (const name of firstParty) expect(templates[name], name).toBe(version)
  expect(templates.react).toBe("^19.3.1")
})

test("the built hamur bin prints the released version", async () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const proc = Bun.spawn(["bun", join(dir, manifest("hamur").bin.hamur), "--version"], {
    stdout: "pipe",
    stderr: "pipe",
  })
  expect((await new Response(proc.stdout).text()).trim()).toBe(version)
  expect(await proc.exited).toBe(0)
})

test("create-hamur ships its bin script, empty dependencies and its own version", () => {
  const pkg = manifest("create-hamur")
  expect(pkg.dependencies).toEqual({})
  expect(pkg.version).toBe(version)
  expect(pkg.bin).toEqual({ "create-hamur": "./bin/create-hamur.mjs" })
  const dir = publishDirs.find((path) => basename(path) === "create-hamur")!
  expect(readFileSync(join(dir, "bin/create-hamur.mjs"), "utf8").startsWith("#!/usr/bin/env node")).toBe(true)
})

test("the published hamur carries the docs Markdown and the skill, and lists both in files", async () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  expect(manifest("hamur").files).toEqual(expect.arrayContaining(["docs", "skills"]))
  expect(
    readdirSync(join(dir, "docs"), { recursive: true })
      .map((name) => slashPath(String(name)))
      .sort(),
  ).toEqual(["agents", "agents/hamur.md", "getting-started.md", "index.md"])
  const skill = readFileSync(join(dir, "skills/hamur/SKILL.md"), "utf8")
  expect(skill).toMatch(/^---\nname: hamur\ndescription: [^\n]+\n---\n/)
  for (const pointer of [
    "node_modules/hamur/docs/agents/hamur.md",
    "node_modules/hamur/docs/",
    "llms.txt",
    "/api/mcp",
    ".hamur/dev.lock",
    "Use a first-party module before you add a package",
    "bunx hamur module replaces",
  ])
    expect(skill, pointer).toContain(pointer)
  expect(
    existsSync(
      join(
        publishDirs.find((path) => basename(path) === "adapter-html")!,
        "docs",
      ),
    ),
  ).toBe(false)
})

test("every file a published manifest names in exports, bin, main and types is in the packed tarball", async () => {
  const missing: string[] = []
  await Promise.all(
    publishDirs.map(async (dir) => {
      const packed = await packedFiles(dir)
      const pkg = manifest(basename(dir))
      for (const target of manifestTargets(pkg)) if (!packed.has(target)) missing.push(`${pkg.name}: ${target}`)
    }),
  )
  expect(missing.sort()).toEqual([])
}, 180_000)

test("bun pm pack lists docs/getting-started.md and skills/hamur/SKILL.md of hamur", async () => {
  const dir = publishDirs.find((path) => basename(path) === "hamur")!
  const listing = await run(["bun", "pm", "pack", "--dry-run"], dir, true)
  expect(listing).toContain("docs/getting-started.md")
  expect(listing).toContain("skills/hamur/SKILL.md")
  expect(listing).not.toContain("errors/E0001.md")
}, 60_000)

test("the plugin for coding agents gets the version of hamur", () => {
  const plugin = JSON.parse(readFileSync(join(copy, "plugins/hamur/.claude-plugin/plugin.json"), "utf8"))
  expect(plugin).toMatchObject({ name: "hamur", version })
})

test("a dry run leaves every package.json as it was", async () => {
  const files = readdirSync(join(copy, "packages")).map((name) => join(copy, "packages", name, "package.json"))
  const before = files.map((file) => readFileSync(file, "utf8"))
  await release({ root: copy, version: "9.8.8", dryRun: true, skipGit: true, skipChecks: true, only: ["adapter-html"] })
  expect(files.map((file) => readFileSync(file, "utf8"))).toEqual(before)
}, 60_000)

test("a version that is not semver is refused before anything is built", async () => {
  await expect(release({ root: copy, version: "v1", skipGit: true, skipChecks: true })).rejects.toThrow("not a semver")
})

test("a preview builds one commit's packages, whose templates install the same commit, and leaves every package.json as it was", async () => {
  const sha = "0123456789abcdef0123456789abcdef01234567"
  const preview = "0.0.0-preview-0123456"
  const names = ["adapter-html", "create-hamur", "hamur", "starters"]
  const files = names.map((name) => join(copy, "packages", name, "package.json"))
  const before = files.map((file) => readFileSync(file, "utf8"))
  const dirs = await release({ ...previewOptions(copy, sha), docs, only: names })
  expect(dirs.map((dir) => basename(dir)).sort()).toEqual(["adapter-html", "hamur"])
  expect(readdirSync(join(copy, "dist-publish")).sort()).toEqual(["adapter-html", "hamur"])
  expect(files.map((file) => readFileSync(file, "utf8"))).toEqual(before)

  const read = (name: string) => JSON.parse(readFileSync(join(copy, "dist-publish", name, "package.json"), "utf8"))
  const core = read("hamur")
  expect([core.version, read("adapter-html").version]).toEqual([preview, preview])
  const templates = core.hamur.templateVersions as Record<string, string>
  for (const [name, range] of Object.entries(templates)) {
    const own = name === "hamur" || name.startsWith("@hamur/")
    if (own) expect(range).toBe(`https://pkg.pr.new/productdevbook/hamur/${name}@${sha}`)
    else expect(range, name).not.toContain("pkg.pr.new")
  }

  const app = join(copy, "preview-app")
  await run(["bun", join(copy, "dist-publish/hamur/bin/hamur.ts"), "init", app, "--framework", "html"], copy, true)
  const { dependencies } = JSON.parse(readFileSync(join(app, "package.json"), "utf8"))
  expect(dependencies).toEqual({
    "@hamur/adapter-html": `https://pkg.pr.new/productdevbook/hamur/@hamur/adapter-html@${sha}`,
    hamur: `https://pkg.pr.new/productdevbook/hamur/hamur@${sha}`,
  })
}, 120_000)

test("--preview without a full commit SHA exits 1 before anything is built", async () => {
  for (const [flag, value] of [
    ["--preview", ""],
    ["--preview=", ""],
    ["--preview=0123456", "0123456"],
    ["--preview=main", "main"],
  ] as const) {
    const proc = Bun.spawn([process.execPath, join(repo, "scripts/release.ts"), flag], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    expect([code, out, err]).toEqual([1, "", `--preview needs a full commit SHA (got "${value}")\n`])
  }
})
