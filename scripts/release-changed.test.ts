import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import {
  breakNeeds,
  consumerBreaks,
  copySources,
  internalEntries,
  moveExamples,
  refusedChange,
  rehearse,
  release,
  releaseTag,
  removedExports,
} from "./release.ts"
import { relativePath } from "./lib/source.ts"

const repo = resolve(import.meta.dir, "..")
const scratch: string[] = []
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true })
})

function folder(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "hamur-release-changed-"))
  scratch.push(dir)
  write(dir, files)
  return dir
}

/** `dir` when `folder` made it: an empty path, or git's own variables, would point the writes and the git commands at the checkout. */
function owned(dir: string): string {
  if (!scratch.includes(dir)) throw new Error(`"${dir}" is not a temporary folder of this test`)
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"])
    if (process.env[name]) throw new Error(`unset ${name}: it points git outside the temporary folder of this test`)
  return dir
}

function write(dir: string, files: Record<string, string>): void {
  owned(dir)
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), text)
  }
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

function git(cwd: string, ...args: string[]): string {
  const proc = Bun.spawnSync(["git", ...args], {
    cwd: owned(cwd),
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "t",
      GIT_AUTHOR_EMAIL: "t@t",
      GIT_COMMITTER_NAME: "t",
      GIT_COMMITTER_EMAIL: "t@t",
    },
  })
  if (proc.exitCode !== 0) throw new Error(proc.stderr.toString())
  return proc.stdout.toString().trim()
}

test("copySources ships a package's migrations folder, every dialect's files, and leaves node_modules out", () => {
  const pkg = folder({
    "src/index.ts": "export {}\n",
    "migrations/sqlite/0001_init.sql": "create table a (id integer);\n",
    "migrations/postgres/0001_init.sql": "create table a (id integer);\n",
    "migrations/node_modules/x.sql": "",
  })
  const publish = folder({})
  copySources(pkg, publish, false)
  expect(readdirSync(join(publish, "migrations"), { recursive: true }).sort()).toEqual([
    "postgres",
    "postgres/0001_init.sql",
    "sqlite",
    "sqlite/0001_init.sql",
  ])
})

test("the internal entries are the exports keys whose last segment is internal, a third one included", () => {
  const core = {
    name: "hamur",
    exports: { ".": "./a.ts", "./server/internal": "./b.ts", "./test/internal": "./c.ts", "./internals": "./d.ts" },
  }
  expect(internalEntries(core)).toEqual(["hamur/server/internal", "hamur/test/internal"])
  const third = { ...core, exports: { ...core.exports, "./x/internal": "./e.ts" } }
  expect(internalEntries(third)).toEqual(["hamur/server/internal", "hamur/test/internal", "hamur/x/internal"])
  const listed = { ...core, hamur: { stability: { "./internals": "internal", ".": "experimental" } } }
  expect(internalEntries(listed)).toEqual(["hamur/server/internal", "hamur/test/internal", "hamur/internals"])
})

describe("removedExports", () => {
  const pkg = (exports: Record<string, unknown>) => json({ name: "hamur", version: "0.0.3", exports })
  const conditions = (file: string) => ({ types: "./x.d.ts", bun: "./src/x.ts", node: file, default: "./src/x.ts" })

  test("a removed key, a removed name, and nothing for an internal entry or a file that is no script", () => {
    const published = folder({
      "package.json": pkg({
        ".": conditions("./dist/index.js"),
        "./kit": conditions("./dist/kit.js"),
        "./server/internal": conditions("./dist/internal.js"),
        "./transitions.css": "./src/transitions.css",
        "./package.json": "./package.json",
      }),
      "dist/index.js": "export const a = 1, b = 2\n",
      "dist/kit.js": "export const k = 1\n",
      "dist/internal.js": "export const sealFor = 1, gone = 2\n",
      "src/transitions.css": ".a {}\n",
    })
    const candidate = folder({
      "package.json": pkg({
        ".": conditions("./dist/index.js"),
        "./server/internal": conditions("./dist/internal.js"),
        "./transitions.css": "./src/transitions.css",
        "./package.json": "./package.json",
      }),
      "dist/index.js": "export const a = 1\n",
      "dist/internal.js": "export const sealFor = 1\n",
      "src/transitions.css": ".b {}\n",
    })
    expect(removedExports(published, candidate)).toEqual(["hamur b", "hamur/kit"])
    expect(removedExports(candidate, candidate)).toEqual([])
  })

  test("a key that a pattern of the candidate matches is kept, and a name its bundle no longer exports is removed", () => {
    const published = folder({
      "package.json": pkg({
        "./diagnostics/server/HAMUR_E2004": conditions("./dist/src/shared/diagnostics/server/HAMUR_E2004.js"),
        "./diagnostics/server/HAMUR_E2005": conditions("./dist/src/shared/diagnostics/server/HAMUR_E2005.js"),
      }),
      "dist/src/shared/diagnostics/server/HAMUR_E2004.js": "export const HAMUR_E2004 = 1\n",
      "dist/src/shared/diagnostics/server/HAMUR_E2005.js": "export const HAMUR_E2005 = 1\n",
    })
    const candidate = folder({
      "package.json": pkg({ "./diagnostics/server/*": conditions("./dist/diagnostics/server.js") }),
      "dist/diagnostics/server.js": "export const HAMUR_E2004 = 1\n",
    })
    expect(removedExports(published, candidate)).toEqual(["hamur/diagnostics/server/HAMUR_E2005 HAMUR_E2005"])
  })
})

describe("consumerBreaks", () => {
  const table = (rows: Record<string, string>) =>
    `export const DIAGNOSTICS = {\n${Object.entries(rows)
      .map(
        ([code, message]) => `  ${code}: { title: "t", message: ${JSON.stringify(message)}, cause: "c", fix: "f" },\n`,
      )
      .join("")}} as const\n`
  const core = (version: string, exports: Record<string, unknown>, rows: Record<string, string>) =>
    folder({
      "package.json": json({ name: "hamur", version, exports }),
      "src/shared/diagnostics/server.ts": table(rows),
    })
  const consumer = (name: string, version: string, files: Record<string, string>) => ({
    name,
    version,
    dir: folder({ "package.json": json({ name, version }), ...files }),
  })
  const angular = () =>
    consumer("@hamur/adapter-angular", "0.0.7", {
      "dist/index.js":
        'import { HAMUR_E4610 } from "hamur/diagnostics/adapter-angular/HAMUR_E4610"\nexport { HAMUR_E4610 }\n',
    })
  const kept = { ".": "./dist/index.js", "./kit": "./dist/kit.js", "./diagnostics/*": "./dist/diagnostics/*.js" }
  const rows = { HAMUR_E2001: "Preset {label} {problem}" }

  test("a subpath the candidate dropped is named, and the others are not", () => {
    const published = core("0.0.8", kept, rows)
    const candidate = core("0.0.9", { ".": "./dist/index.js", "./kit": "./dist/kit.js" }, rows)
    const found = consumer("@hamur/fonts", "0.0.4", {
      "src/index.ts":
        'import "hamur"\nimport "hamur/kit"\nimport "hamur/gone"\nimport type {} from "hamur/types-only"\n',
    })
    expect(consumerBreaks(candidate, published, [found])).toEqual([
      "@hamur/fonts 0.0.4 accepts hamur 0.0.9 and imports hamur/gone, which hamur 0.0.9 does not export; keep the path, or release the package again with a range that excludes hamur 0.0.9",
    ])
  })

  test("a null target of a longer pattern is not exported", () => {
    const published = core("0.0.8", kept, rows)
    const candidate = core("0.0.9", { ...kept, "./diagnostics/adapter-angular/*": null }, rows)
    expect(consumerBreaks(candidate, published, [angular()])).toEqual([
      "@hamur/adapter-angular 0.0.7 accepts hamur 0.0.9 and imports hamur/diagnostics/adapter-angular/HAMUR_E4610, which hamur 0.0.9 does not export; keep the path, or release the package again with a range that excludes hamur 0.0.9",
    ])
  })

  test("a code the candidate lacks, and one whose row gained a placeholder", () => {
    const published = core("0.0.8", kept, { ...rows, HAMUR_E2002: "Spec {spec}" })
    const candidate = core("0.0.9", kept, { HAMUR_E2001: "Preset {label} {problem} {file}" })
    const i18n = consumer("@hamur/i18n", "0.0.8", {
      "src/index.ts":
        'import { diagnostic } from "hamur/kit"\ndiagnostic("HAMUR_E2001", { label, problem })\ndiagnostic("HAMUR_E2002", { spec })\n',
    })
    expect(consumerBreaks(candidate, published, [i18n])).toEqual([
      "@hamur/i18n 0.0.8 accepts hamur 0.0.9 and fills HAMUR_E2001 with {label}, {problem}; its message in hamur 0.0.9 names {label}, {problem}, {file}",
      "@hamur/i18n 0.0.8 accepts hamur 0.0.9 and writes HAMUR_E2002 through hamur's table, which hamur 0.0.9 does not hold",
    ])
  })

  test("a code the package's own table defines is not read from hamur", () => {
    const published = core("0.0.8", kept, rows)
    const candidate = core("0.0.9", kept, rows)
    const own = consumer("@hamur/auth", "0.0.2", {
      "src/diagnostics.ts": 'export const DIAGNOSTICS = {\n  HAMUR_E5101: { message: "x" },\n} as const\n',
      "src/index.ts": 'fail("HAMUR_E5101")\n',
    })
    expect(consumerBreaks(candidate, published, [own])).toEqual([])
  })

  test("@hamur/adapter-angular 0.0.7 holds against a candidate that keeps every 0.0.8 key", () => {
    const published = core("0.0.8", kept, rows)
    expect(consumerBreaks(core("0.0.9", kept, rows), published, [angular()])).toEqual([])
  })

  test("a 0.1.0 candidate without ./diagnostics/* breaks the package whose range was widened", () => {
    const published = core("0.0.8", kept, rows)
    const candidate = core("0.1.0", { ".": "./dist/index.js" }, rows)
    expect(consumerBreaks(candidate, published, [angular()])).toEqual([
      "@hamur/adapter-angular 0.0.7 accepts hamur 0.1.0 and imports hamur/diagnostics/adapter-angular/HAMUR_E4610, which hamur 0.1.0 does not export; keep the path, or release the package again with a range that excludes hamur 0.1.0",
    ])
  })
})

test("breakNeeds asks for a minor below 1.0 and a major from 1.0", () => {
  expect(breakNeeds("0.0.10", "0.0.9")).toEqual({ kind: "patch", next: "0.1.0" })
  expect(breakNeeds("0.1.0", "0.0.9")).toBeUndefined()
  expect(breakNeeds("1.4.1", "1.4.0")).toEqual({ kind: "patch", next: "2.0.0" })
  expect(breakNeeds("1.5.0", "1.4.0")).toEqual({ kind: "minor", next: "2.0.0" })
  expect(breakNeeds("2.0.0", "1.4.0")).toBeUndefined()
})

test("a changed or removed declaration needs a major from 1.0, an experimental one a minor, and both a minor below", () => {
  const stable = { specifier: "hamur/app", name: "useRoute", kind: "changed", tier: "stable" } as const
  const experimental = { specifier: "hamur/app", name: "useTools", kind: "removed", tier: "experimental" } as const
  const both = [experimental, stable]
  expect(refusedChange("1.4.1", "1.4.0", both)).toEqual({
    what: "changes hamur/app useRoute",
    kind: "patch",
    next: "2.0.0",
  })
  expect(refusedChange("1.5.0", "1.4.0", both)).toEqual({
    what: "changes hamur/app useRoute",
    kind: "minor",
    next: "2.0.0",
  })
  expect(refusedChange("2.0.0", "1.4.0", both)).toBeUndefined()
  expect(refusedChange("1.4.1", "1.4.0", [experimental])).toEqual({
    what: "removes hamur/app useTools, which is experimental",
    kind: "patch",
    next: "1.5.0",
  })
  expect(refusedChange("1.5.0", "1.4.0", [experimental])).toBeUndefined()
  expect(refusedChange("0.6.1", "0.6.0", [stable])?.next).toBe("0.7.0")
  expect(refusedChange("0.6.1", "0.6.0", [experimental])?.next).toBe("0.7.0")
  expect(refusedChange("0.7.0", "0.6.0", both)).toBeUndefined()
})

test("breakNeeds asks for a minor when what breaks is experimental", () => {
  expect(breakNeeds("0.1.1", "0.1.0", "experimental")).toEqual({ kind: "patch", next: "0.2.0" })
  expect(breakNeeds("1.4.1", "1.4.0", "experimental")).toEqual({ kind: "patch", next: "1.5.0" })
  expect(breakNeeds("1.5.0", "1.4.0", "experimental")).toBeUndefined()
  expect(breakNeeds("2.0.0", "1.4.0", "experimental")).toBeUndefined()
})

test("moveExamples writes the exact version of every first-party range in the examples, the samples and bun.lock, and nothing else", () => {
  const lock = (version: string, range: string) => `{
  "lockfileVersion": 2,
  "workspaces": {
    "": {
      "name": "root",
      "devDependencies": {
        "hamur": "^0.0.1",
      },
    },
    "examples/site": {
      "name": "site",
      "dependencies": {
        "@hamur/same": "${range}",
        "hamur": "${range}",
        "react": "^0.0.2",
      },
    },
    "packages/hamur": {
      "name": "hamur",
      "version": "${version}",
    },
    "packages/same": {
      "name": "@hamur/same",
      "version": "${version}",
      "peerDependencies": {
        "hamur": "workspace:*",
      },
    },
  },
  "packages": {
    "hamur": ["hamur@workspace:packages/hamur"],
  },
}
`
  const manifest = (dependencies: Record<string, string>, section = "dependencies") =>
    json({ name: "x", [section]: dependencies })
  const root = folder({
    "packages/hamur/package.json": json({ name: "hamur", version: "0.0.2" }),
    "packages/same/package.json": json({ name: "@hamur/same", version: "0.0.2" }),
    "examples/site/package.json": manifest({ "@hamur/same": "^0.0.2", hamur: "^0.0.2", react: "^0.0.2" }),
    "examples/linked/package.json": manifest(
      { hamur: "workspace:*", "@hamur/adapter-ui": "^0.0.2" },
      "devDependencies",
    ),
    "apps/web/samples/modules/package.json": manifest({ hamur: "^0.0.2" }, "peerDependencies"),
    "bun.lock": lock("0.0.2", "^0.0.2"),
  })
  const written = moveExamples(root, "0.0.3")
  expect(written.map((file) => relativePath(root, file))).toEqual([
    "examples/site/package.json",
    "apps/web/samples/modules/package.json",
    "bun.lock",
  ])
  const read = (file: string) => JSON.parse(readFileSync(join(root, file), "utf8"))
  expect(read("examples/site/package.json").dependencies).toEqual({
    "@hamur/same": "0.0.3",
    hamur: "0.0.3",
    react: "^0.0.2",
  })
  expect(read("examples/linked/package.json").devDependencies).toEqual({
    "@hamur/adapter-ui": "^0.0.2",
    hamur: "workspace:*",
  })
  expect(read("apps/web/samples/modules/package.json").peerDependencies).toEqual({ hamur: "0.0.3" })
  expect(readFileSync(join(root, "bun.lock"), "utf8")).toBe(lock("0.0.3", "0.0.3"))
  expect(moveExamples(root, "0.0.3")).toEqual([])
  moveExamples(root, "0.1.0")
  expect(read("examples/site/package.json").dependencies.hamur).toBe("0.1.0")
  expect(readFileSync(join(root, "bun.lock"), "utf8")).toBe(lock("0.1.0", "0.1.0"))
})

describe("a release against a registry", () => {
  type Published = { manifest: Record<string, any>; file: string }
  const registry = new Map<string, Published[]>()
  let server: ReturnType<typeof Bun.serve>
  let root = ""
  let docs = ""
  let tarballs = ""
  const requests: string[] = []
  const before = process.env.npm_config_registry
  const ALL = ["adapter-react", "fresh", "fumadocs", "hamur", "icon", "starters"]

  async function pack(dir: string): Promise<Published> {
    const out = Bun.spawnSync(["npm", "pack", "--silent", "--ignore-scripts", "--pack-destination", tarballs], {
      cwd: dir,
    })
    if (out.exitCode !== 0) throw new Error(out.stderr.toString())
    const file = out.stdout.toString().trim().split("\n").at(-1)!
    return { manifest: JSON.parse(readFileSync(join(dir, "package.json"), "utf8")), file }
  }

  async function publish(dir: string): Promise<void> {
    const packed = await pack(dir)
    registry.set(packed.manifest.name, [...(registry.get(packed.manifest.name) ?? []), packed])
  }

  const stub = (manifest: Record<string, unknown>, files: Record<string, string>) =>
    publish(folder({ "package.json": json(manifest), ...files }))

  const stubIcon = (source = "export const icon = 1\n") =>
    stub({ name: "@hamur/icon", version: "0.0.2", exports: { ".": "./src/index.ts" } }, { "src/index.ts": source })

  function lines(log: ReturnType<typeof spyOn>): string[] {
    return log.mock.calls
      .map((call: unknown[]) => String(call[0]))
      .filter((line: string) => /^(?:hamur|@hamur\/\S+) \S+ (?:→|\(first release\))/.test(line))
  }

  async function quietly<T>(work: () => Promise<T>): Promise<{ value: T; lines: string[] }> {
    const log = spyOn(console, "log").mockImplementation(() => {})
    const out = spyOn(process.stdout, "write").mockImplementation(() => true)
    try {
      const value = await work()
      return { value, lines: lines(log) }
    } finally {
      log.mockRestore()
      out.mockRestore()
    }
  }

  const read = (file: string) => JSON.parse(readFileSync(join(root, file), "utf8"))
  const manifestOf = (name: string) => read(join("dist-publish", name, "package.json"))
  const options = (version: string) => ({
    root: owned(root),
    version,
    docs,
    dryRun: true,
    skipGit: true,
    skipChecks: true,
  })

  function setVersion(dir: string, version: string): void {
    const file = join(owned(root), "packages", dir, "package.json")
    writeFileSync(file, json({ ...JSON.parse(readFileSync(file, "utf8")), version }))
  }

  const plain = (name: string, version: string, peers: Record<string, string>) =>
    json({
      name,
      version,
      type: "module",
      license: "MIT",
      exports: { ".": "./src/index.ts" },
      peerDependencies: peers,
    })

  beforeAll(async () => {
    tarballs = folder({})
    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        const { origin, pathname } = new URL(request.url)
        requests.push(pathname)
        if (pathname.startsWith("/-/")) return new Response(Bun.file(join(tarballs, basename(pathname))))
        const name = decodeURIComponent(pathname.slice(1))
        const versions = registry.get(name)
        if (!versions) return new Response("not found", { status: 404 })
        return Response.json({
          name,
          "dist-tags": { latest: versions.at(-1)!.manifest.version },
          versions: Object.fromEntries(
            versions.map(({ manifest, file }) => [
              manifest.version,
              { ...manifest, dist: { tarball: `${origin}/-/${file}` } },
            ]),
          ),
        })
      },
    })
    process.env.npm_config_registry = server.url.href

    const tsconfig = json({
      compilerOptions: {
        target: "ESNext",
        module: "ESNext",
        moduleResolution: "bundler",
        types: ["bun"],
        strict: true,
        skipLibCheck: true,
        allowImportingTsExtensions: true,
        noEmit: true,
        paths: {
          hamur: ["../packages/hamur/src/index.ts"],
          "hamur/server/internal": ["../packages/hamur/src/server/internal.ts"],
        },
      },
    })
    docs = folder({ "getting-started.md": "# Getting started\n" })
    root = folder({
      "tsconfig/core.json": tsconfig,
      "tsconfig/react.json": tsconfig,
      "packages/hamur/package.json": json({
        name: "hamur",
        version: "0.0.2",
        type: "module",
        license: "MIT",
        exports: { ".": "./src/index.ts", "./server/internal": "./src/server/internal.ts" },
        hamur: { templateVersions: { hamur: "^0.0.2", "@hamur/adapter-react": "^0.0.2", react: "^19.3.0" } },
      }),
      "packages/hamur/src/index.ts": "export const version = 1\n",
      "packages/hamur/src/server/internal.ts": "export const secret = 2\n",
      "packages/adapter-react/package.json": plain("@hamur/adapter-react", "0.0.2", {
        hamur: "workspace:*",
        react: "^19.3.0",
      }),
      "packages/adapter-react/src/index.ts": "export const adapter = 1\n",
      "packages/fumadocs/package.json": plain("@hamur/fumadocs", "0.0.2", {
        "@hamur/adapter-react": "workspace:*",
        hamur: "workspace:*",
      }),
      "packages/fumadocs/src/index.ts": "export const docs = 1\n",
      "packages/icon/package.json": plain("@hamur/icon", "0.0.2", { hamur: "workspace:*" }),
      "packages/icon/src/index.ts": "export const icon = 1\n",
      "packages/fresh/package.json": plain("@hamur/fresh", "0.0.1", { hamur: "workspace:*" }),
      "packages/fresh/src/index.ts": "export const fresh = 1\n",
      "packages/draft/package.json": json({
        ...JSON.parse(plain("@hamur/draft", "0.0.1", { hamur: "workspace:*" })),
        private: true,
      }),
      "packages/draft/src/index.ts": "export const draft = 1\n",
      "packages/starters/package.json": json({
        name: "@hamur/starters",
        version: "0.0.2",
        license: "MIT",
        files: ["*/**"],
      }),
      "packages/starters/blog/react/package.json": json({
        name: "{{name}}",
        dependencies: { "@hamur/adapter-react": "^0.0.2", hamur: "^0.0.2", react: "^19.3.0" },
      }),
    })
    symlinkSync(join(repo, "node_modules"), join(root, "node_modules"))
    write(root, { ".gitignore": "node_modules\ndist\ndist-publish\n" })
    git(root, "init", "-q", "-b", "main")
    git(root, "add", ".")
    git(root, "commit", "-q", "-m", "chore: the fixture")

    await stub(
      {
        name: "hamur",
        version: "0.0.2",
        exports: { ".": "./src/index.ts", "./server/internal": "./src/server/internal.ts" },
      },
      { "src/index.ts": "export const version = 1\n", "src/server/internal.ts": "export const old = 1\n" },
    )
    await stub(
      {
        name: "@hamur/adapter-react",
        version: "0.0.2",
        exports: { ".": "./src/index.ts" },
        peerDependencies: { hamur: ">=0.0.2 <0.1.0", react: "^19.3.0" },
      },
      { "src/index.ts": "export const adapter = 1\n" },
    )
    await stub(
      {
        name: "@hamur/fumadocs",
        version: "0.0.2",
        exports: { ".": "./src/index.ts" },
        peerDependencies: { "@hamur/adapter-react": ">=0.0.2 <0.1.0" },
      },
      { "src/index.ts": "export const docs = 1\n" },
    )
    await stubIcon()
  }, 60_000)

  afterAll(async () => {
    if (before === undefined) delete process.env.npm_config_registry
    else process.env.npm_config_registry = before
    await server?.stop(true)
  })

  test("every package but a private one is built at the release's version, one whose files did not change too, with every first-party range exact", async () => {
    const { value, lines } = await quietly(() => release(options("0.0.3")))
    expect(lines).toEqual([
      "@hamur/adapter-react 0.0.2 → 0.0.3",
      "@hamur/fresh 0.0.3 (first release)",
      "@hamur/fumadocs 0.0.2 → 0.0.3",
      "hamur 0.0.2 → 0.0.3",
      "@hamur/icon 0.0.2 → 0.0.3",
      "@hamur/starters 0.0.3 (first release)",
    ])
    expect(value.map((dir) => basename(dir))).toEqual(ALL)
    for (const name of ALL) expect(manifestOf(name).version, name).toBe("0.0.3")
    expect(manifestOf("adapter-react").peerDependencies).toEqual({ hamur: "0.0.3", react: "^19.3.0" })
    expect(manifestOf("fumadocs").peerDependencies).toEqual({ "@hamur/adapter-react": "0.0.3", hamur: "0.0.3" })
    expect(manifestOf("hamur").hamur.templateVersions).toEqual({
      hamur: "0.0.3",
      "@hamur/adapter-react": "0.0.3",
      "@hamur/fresh": "0.0.3",
      "@hamur/fumadocs": "0.0.3",
      "@hamur/icon": "0.0.3",
      "@hamur/starters": "0.0.3",
      react: "^19.3.0",
    })
    expect(read("dist-publish/starters/blog/react/package.json").dependencies).toEqual({
      "@hamur/adapter-react": "0.0.3",
      hamur: "0.0.3",
      react: "^19.3.0",
    })
    expect(read("packages/fumadocs/package.json").version).toBe("0.0.2")
    expect(read("packages/fresh/package.json").version).toBe("0.0.1")
    expect(read("packages/starters/blog/react/package.json").dependencies.hamur).toBe("^0.0.2")
  }, 180_000)

  test("the checkout and npm must agree, and every package must be newer than its npm latest", async () => {
    try {
      setVersion("icon", "0.0.5")
      await expect(release(options("0.0.3"))).rejects.toThrow(
        "@hamur/icon 0.0.5 in packages/icon/package.json is not on npm; finish the release that set it (run the release workflow of its tag again) first",
      )
      await stub(
        { name: "@hamur/icon", version: "0.0.6", exports: { ".": "./src/index.ts" } },
        { "src/index.ts": "export const icon = 1\n" },
      )
      setVersion("icon", "0.0.2")
      await expect(release(options("0.0.3"))).rejects.toThrow(
        "@hamur/icon is 0.0.2 in packages/icon/package.json and 0.0.6 on npm; they must agree before a release",
      )
      registry.set("@hamur/icon", registry.get("@hamur/icon")!.slice(0, 1))
      setVersion("fumadocs", "0.0.3")
      await stub(
        {
          name: "@hamur/fumadocs",
          version: "0.0.3",
          exports: { ".": "./src/index.ts" },
          peerDependencies: { "@hamur/adapter-react": ">=0.0.2 <0.1.0" },
        },
        { "src/index.ts": "export const docs = 1\n" },
      )
      await expect(release(options("0.0.3"))).rejects.toThrow(
        "@hamur/fumadocs 0.0.3 is not newer than 0.0.3, the latest @hamur/fumadocs on npm",
      )
    } finally {
      git(root, "checkout", "--", "packages")
      registry.set("@hamur/icon", registry.get("@hamur/icon")!.slice(0, 1))
      registry.set("@hamur/fumadocs", registry.get("@hamur/fumadocs")!.slice(0, 1))
    }
    await expect(release(options("0.0.2"))).rejects.toThrow(
      "hamur 0.0.2 is not newer than 0.0.2, the latest hamur on npm",
    )
  }, 60_000)

  test("a patch that removes an export of any package is refused", async () => {
    try {
      registry.delete("@hamur/icon")
      await stubIcon("export const icon = 1, gone = 2\n")
      await expect(quietly(() => release(options("0.0.3")))).rejects.toThrow(
        "hamur 0.0.3 is a patch release, but @hamur/icon has a breaking change (removes @hamur/icon gone); release 0.1.0",
      )
      expect(read("packages/icon/package.json").version).toBe("0.0.2")
    } finally {
      // A second 0.0.2 has the file name of the first one's tarball, so the first one is packed again.
      registry.delete("@hamur/icon")
      await stubIcon()
    }
  }, 180_000)

  test("a published package whose range accepts the release and that imports a removed path stops a patch, though the release publishes it again; a range that excludes a minor passes", async () => {
    write(root, {
      "packages/user/package.json": plain("@hamur/user", "0.0.1", { hamur: "workspace:*" }),
      "packages/user/src/index.ts": "export const user = 1\n",
    })
    const publishUser = (range: string) =>
      stub(
        {
          name: "@hamur/user",
          version: "0.0.1",
          exports: { ".": "./src/index.ts" },
          peerDependencies: { hamur: range },
        },
        { "dist/index.js": 'import "hamur"\nimport "hamur/server/gone"\n' },
      )
    const only = ["hamur", "user"]
    try {
      await publishUser(">=0.0.2")
      await expect(quietly(() => release({ ...options("0.0.3"), only }))).rejects.toThrow(
        "@hamur/user 0.0.1 accepts hamur 0.0.3 and imports hamur/server/gone, which hamur 0.0.3 does not export; keep the path, or release the package again with a range that excludes hamur 0.0.3",
      )
      await publishUser(">=0.0.2 <0.1.0")
      const { lines } = await quietly(() => release({ ...options("0.1.0"), only }))
      expect(lines).toEqual(["hamur 0.0.2 → 0.1.0", "@hamur/user 0.0.1 → 0.1.0"])
      await expect(quietly(() => release({ ...options("0.0.3"), only }))).rejects.toThrow(
        "@hamur/user 0.0.1 accepts hamur 0.0.3 and imports hamur/server/gone",
      )
    } finally {
      rmSync(join(owned(root), "packages/user"), { recursive: true, force: true })
      registry.delete("@hamur/user")
    }
  }, 180_000)

  test("a patch over a breaking commit under a package's directory is refused, and the same release as a minor passes", async () => {
    write(root, { "packages/adapter-react/src/index.ts": "export const adapter = 1, location = 2\n" })
    git(root, "add", ".")
    git(root, "commit", "-q", "-m", "feat(adapter-react)!: rename useRoute to useLocation")
    const sha = git(root, "rev-parse", "--short=7", "HEAD")
    await expect(quietly(() => release(options("0.0.3")))).rejects.toThrow(
      `hamur 0.0.3 is a patch release, but @hamur/adapter-react has a breaking change (${sha} feat(adapter-react)!: rename useRoute to useLocation); release 0.1.0`,
    )
    expect(read("packages/adapter-react/package.json").version).toBe("0.0.2")
    const { lines } = await quietly(() => release(options("0.1.0")))
    expect(lines).toContain("@hamur/adapter-react 0.0.2 → 0.1.0")
  }, 180_000)

  test("a release writes the exact version into the examples and bun.lock and lists them in its git add line", async () => {
    const lock = (version: string, range: string) => `{
  "lockfileVersion": 2,
  "workspaces": {
    "examples/site": {
      "name": "site",
      "dependencies": {
        "@hamur/adapter-react": "${range}",
        "hamur": "${range}",
        "react": "^0.0.2",
      },
    },
    "packages/adapter-react": {
      "name": "@hamur/adapter-react",
      "version": "${version}",
    },
    "packages/draft": {
      "name": "@hamur/draft",
      "version": "0.0.1",
    },
    "packages/hamur": {
      "name": "hamur",
      "version": "${version}",
    },
  },
}
`
    write(root, {
      "examples/site/package.json": json({
        name: "site",
        dependencies: { "@hamur/adapter-react": "^0.0.2", hamur: "^0.0.2", react: "^0.0.2" },
      }),
      "bun.lock": lock("0.0.2", "^0.0.2"),
    })
    git(root, "add", ".")
    git(root, "commit", "-q", "-m", "chore: the examples")
    const log = spyOn(console, "log").mockImplementation(() => {})
    const out = spyOn(process.stdout, "write").mockImplementation(() => true)
    let printed: string[] = []
    try {
      await release({ root, version: "0.1.0", docs, skipGit: true, skipChecks: true })
      printed = log.mock.calls.map((call: unknown[]) => String(call[0]))
    } finally {
      log.mockRestore()
      out.mockRestore()
    }
    try {
      expect(read("examples/site/package.json").dependencies).toEqual({
        "@hamur/adapter-react": "0.1.0",
        hamur: "0.1.0",
        react: "^0.0.2",
      })
      expect(readFileSync(join(root, "bun.lock"), "utf8")).toBe(lock("0.1.0", "0.1.0"))
      for (const dir of ALL) expect(read(`packages/${dir}/package.json`).version, dir).toBe("0.1.0")
      expect(read("packages/draft/package.json").version).toBe("0.0.1")
      expect(read("packages/hamur/package.json").hamur.templateVersions["@hamur/adapter-react"]).toBe("0.1.0")
      const add = printed.find((line) => line.startsWith("  git add "))!
      expect(add.split(" ")).toEqual(
        expect.arrayContaining([
          "examples/site/package.json",
          "bun.lock",
          "packages/fumadocs/package.json",
          "packages/starters/blog/react/package.json",
        ]),
      )
    } finally {
      git(root, "checkout", "--", ".")
      rmSync(join(owned(root), "CHANGELOG.md"), { force: true })
    }
  }, 180_000)

  describe("--rehearse on a commit after the last tag", () => {
    const ICON = "packages/icon/src/index.ts"
    const LOST = { [ICON]: "export const other = 1\n" }

    function commit(message: string, files: Record<string, string>): void {
      write(root, files)
      git(root, "add", ".")
      git(root, "commit", "-q", "-m", message)
    }

    /** The version of `hamur` a rehearsal builds once `prepare` has committed on top of the tag of the released version. */
    async function rehearsed(prepare: () => void, work = () => rehearse(root, docs)): Promise<string> {
      const at = git(root, "rev-parse", "HEAD")
      git(root, "tag", "v0.0.2")
      try {
        prepare()
        await quietly(work)
        return manifestOf("hamur").version
      } finally {
        git(root, "reset", "-q", "--hard", at)
        git(root, "tag", "-d", "v0.0.2")
      }
    }

    test("without a commit marked breaking it builds the next patch", async () => {
      expect(await rehearsed(() => commit("feat(icon): two", { [ICON]: "export const icon = 1, two = 2\n" }))).toBe(
        "0.0.3",
      )
      expect(read("packages/hamur/package.json").version).toBe("0.0.2")
    }, 180_000)

    test("a commit marked breaking makes it the next minor, and the export it removed may be gone", async () => {
      expect(await rehearsed(() => commit("feat(icon)!: rename icon to other", LOST))).toBe("0.1.0")
      expect(read("packages/hamur/package.json").version).toBe("0.0.2")
    }, 180_000)

    test("a BREAKING CHANGE footer alone is a mark", async () => {
      const message = "refactor(icon): one name\n\nBREAKING CHANGE: import `other`, not `icon`."
      expect(await rehearsed(() => commit(message, LOST))).toBe("0.1.0")
    }, 180_000)

    test("an export that is gone without a mark on its package fails and names the mark, also beside another package's mark", async () => {
      const refusal =
        '@hamur/icon icon is no longer exported, and no commit since v0.0.2 that changes packages/icon is marked breaking; write "!" after the type of the commit that removes it ("feat!: ...") and a line "BREAKING CHANGE: <what an app must change>" at the end of its message'
      await expect(rehearsed(() => commit("feat(icon): other", LOST))).rejects.toThrow(refusal)
      await expect(
        rehearsed(() => {
          commit("feat(icon): other", LOST)
          commit("feat(fumadocs)!: pages", { "packages/fumadocs/src/index.ts": "export const docs = 1, pages = 2\n" })
        }),
      ).rejects.toThrow(refusal)
    }, 180_000)

    describe("with an API report at the last tag", () => {
      const REPORT = "packages/icon/api-report.d.ts"
      const reported = (type: string) => ({
        [REPORT]: `// @hamur/icon\ndeclare module "@hamur/icon" {\n  export function icon(name: string): ${type}\n}\n`,
      })
      const notes = () => readFileSync(join(root, "dist-publish/release-notes.md"), "utf8")
      let at = ""

      beforeAll(() => {
        at = git(root, "rev-parse", "HEAD")
        commit("chore: the report", reported("string"))
      })
      afterAll(() => {
        git(root, "reset", "-q", "--hard", at)
      })

      test("a changed declaration without a mark fails and names it", async () => {
        await expect(rehearsed(() => commit("feat(icon): a number", reported("number")))).rejects.toThrow(
          '@hamur/icon icon has another declaration, and no commit since v0.0.2 that changes packages/icon is marked breaking; write "!" after the type of the commit that changes it ("feat!: ...")',
        )
      }, 180_000)

      test("a changed declaration with a mark makes it the next minor, whose changelog lists it", async () => {
        expect(await rehearsed(() => commit("feat(icon)!: a number", reported("number")))).toBe("0.1.0")
        expect(notes()).toContain("  - Declarations of `@hamur/icon`: changed `icon`\n")
      }, 180_000)

      test("a patch over a changed declaration is refused", async () => {
        await expect(
          rehearsed(
            () => commit("feat(icon): a number", reported("number")),
            () => release(options("0.0.3")),
          ),
        ).rejects.toThrow(
          "hamur 0.0.3 is a patch release, but @hamur/icon has a breaking change (changes @hamur/icon icon); release 0.1.0",
        )
      }, 180_000)

      test("an added declaration needs no mark", async () => {
        const added = reported("string")[REPORT]!.replace("  export", "  export const added: 1\n  export")
        expect(await rehearsed(() => commit("feat(icon): added", { [REPORT]: added }))).toBe("0.0.3")
        expect(notes()).not.toContain("Breaking Changes")
      }, 180_000)
    })

    test("the commits of a pull request, merged into its base as CI checks it out, are read as one", async () => {
      try {
        const version = await rehearsed(() => {
          git(root, "checkout", "-q", "-b", "topic")
          commit("feat(icon): other", LOST)
          commit("feat!: pages", { "packages/fumadocs/src/index.ts": "export const docs = 1, pages = 2\n" })
          git(root, "checkout", "-q", "main")
          git(root, "merge", "-q", "--no-ff", "-m", "Merge topic into main", "topic")
        })
        expect(version).toBe("0.1.0")
      } finally {
        git(root, "branch", "-D", "topic")
      }
    }, 180_000)
  })

  test("--tag builds every package, makes no request, and checks the tag and that every package has hamur's version", async () => {
    for (const dir of ALL) setVersion(dir, "0.0.3")
    git(root, "commit", "-q", "-am", "chore: release v0.0.3")
    git(root, "tag", "v0.0.3")
    requests.length = 0
    const { value } = await quietly(() => releaseTag(root, "v0.0.3", docs))
    expect(value.map((dir) => basename(dir))).toEqual(ALL)
    expect(readdirSync(join(root, "dist-publish")).sort()).toEqual(ALL)
    expect(manifestOf("fumadocs").peerDependencies).toEqual({ "@hamur/adapter-react": "0.0.3", hamur: "0.0.3" })
    expect(requests).toEqual([])

    await expect(releaseTag(root, "v0.0.4", docs)).rejects.toThrow(
      "The tag is v0.0.4 and hamur is 0.0.3 in packages/hamur/package.json",
    )
    for (const dir of ALL) setVersion(dir, dir === "fresh" ? "0.0.5" : "0.0.4")
    git(root, "commit", "-q", "-am", "chore: release v0.0.4")
    git(root, "tag", "v0.0.4")
    await expect(releaseTag(root, "v0.0.4", docs)).rejects.toThrow(
      "@hamur/fresh is 0.0.5 in packages/fresh/package.json and hamur is 0.0.4; every package is released at hamur's version",
    )
  }, 180_000)

  test("--rehearse builds the release the commit sets while no tag names it, and the next release once one does", async () => {
    const stdout = spyOn(process.stdout, "write").mockImplementation(() => true)
    const log = spyOn(console, "log").mockImplementation(() => {})
    try {
      await expect(rehearse(owned(root))).rejects.toThrow(
        "@hamur/adapter-react 0.0.4 in packages/adapter-react/package.json is not on npm; finish the release that set it (run the release workflow of its tag again) first",
      )
      git(root, "tag", "-d", "v0.0.4")
      setVersion("fresh", "0.0.4")
      git(root, "commit", "-q", "-a", "--amend", "--no-edit")
      requests.length = 0
      const dirs = await rehearse(root, docs)
      expect(dirs.map((dir) => basename(dir))).toEqual(ALL)
      for (const name of ALL) expect(manifestOf(name).version, name).toBe("0.0.4")
      expect(manifestOf("fumadocs").peerDependencies).toEqual({ "@hamur/adapter-react": "0.0.4", hamur: "0.0.4" })
      expect(requests).toEqual([])
    } finally {
      stdout.mockRestore()
      log.mockRestore()
    }
  }, 180_000)
})
