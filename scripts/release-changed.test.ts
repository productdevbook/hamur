import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import {
  breakNeeds,
  consumerBreaks,
  coreReason,
  importsInternal,
  internalEntries,
  nextVersion,
  packageCommits,
  packedDifference,
  peerOrder,
  moveExamples,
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

function write(dir: string, files: Record<string, string>): void {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), text)
  }
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

function git(cwd: string, ...args: string[]): string {
  const proc = Bun.spawnSync(["git", ...args], {
    cwd,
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

const ENTRIES = ["hamur/server/internal", "hamur/test/internal"]

describe("the two kinds", () => {
  test("the internal entries are the core's exports keys whose last segment is internal, a third one included", () => {
    const core = {
      name: "hamur",
      exports: { ".": "./a.ts", "./server/internal": "./b.ts", "./test/internal": "./c.ts", "./internals": "./d.ts" },
    }
    expect(internalEntries(core)).toEqual(ENTRIES)
    const third = { ...core, exports: { ...core.exports, "./x/internal": "./e.ts" } }
    expect(internalEntries(third)).toEqual([...ENTRIES, "hamur/x/internal"])
    const dir = folder({ "src/a.ts": 'import { y } from "hamur/x/internal"\nexport const a = y\n' })
    expect(coreReason("@hamur/x", dir, internalEntries(third))).toBe("imports hamur/x/internal")
    expect(coreReason("@hamur/x", dir, internalEntries(core))).toBeUndefined()
  })

  test("a value of an internal entry makes a package core-versioned; a type, a comment or a string does not", () => {
    const kind = (files: Record<string, string>) => coreReason("@hamur/x", folder(files), ENTRIES)
    expect(kind({ "dist/a.js": 'import { sealFor } from "hamur/server/internal"\nexport const a = sealFor\n' })).toBe(
      "imports hamur/server/internal",
    )
    expect(
      kind({ "src/mount.ts": 'import { mountServer } from "hamur/test/internal"\nexport const m = mountServer\n' }),
    ).toBe("imports hamur/test/internal")
    expect(
      kind({
        "src/c.svelte":
          '<script lang="ts">\n  import { cookieValues } from "hamur/server/internal"\n  cookieValues\n</script>\n',
      }),
    ).toBe("imports hamur/server/internal")
    expect(
      kind({ "src/types.ts": 'import type { PropsOf } from "hamur/test/internal"\nexport type P = PropsOf<1>\n' }),
    ).toBeUndefined()
    expect(
      kind({
        "src/note.ts":
          '// import { sealFor } from "hamur/server/internal"\nexport const note = "hamur/server/internal"\n',
      }),
    ).toBeUndefined()
    expect(
      importsInternal(folder({ "templates/x.ts": 'import "hamur/server/internal/x"\n' }), ["templates"], ENTRIES),
    ).toBe("hamur/server/internal")
  })

  test("hamur, create-hamur and @hamur/starters are core-versioned by name", () => {
    const empty = folder({})
    expect(coreReason("hamur", empty, ENTRIES)).toBe("")
    expect(coreReason("create-hamur", empty, ENTRIES)).toBe("names hamur's version")
    expect(coreReason("@hamur/starters", empty, ENTRIES)).toBe("names hamur's version")
    expect(coreReason("@hamur/fonts", empty, ENTRIES)).toBeUndefined()
  })
})

describe("packedDifference", () => {
  const manifest = {
    name: "@hamur/icon",
    version: "0.0.3",
    peerDependencies: { hamur: ">=0.0.3 <0.1.0", react: "^19" },
  }
  const tree = (pkg: unknown, index = "export const a = 1\n") =>
    folder({ "package.json": json(pkg), "dist/index.js": index, "src/index.ts": "export const a = 1\n" })

  test("equal trees, and trees that differ in version and first-party peer ranges only, give []", () => {
    expect(packedDifference(tree(manifest), tree(manifest))).toEqual([])
    const moved = { ...manifest, version: "0.0.4", peerDependencies: { hamur: ">=0.0.9 <0.1.0", react: "^19" } }
    expect(packedDifference(tree(manifest), tree(moved))).toEqual([])
  })

  test("one byte, a first-party peer key, another peer's range and a file on one side are listed", () => {
    expect(packedDifference(tree(manifest), tree(manifest, "export const a = 2\n"))).toEqual(["dist/index.js"])
    const added = {
      ...manifest,
      peerDependencies: { ...manifest.peerDependencies, "@hamur/adapter-react": ">=0.0.1 <0.1.0" },
    }
    expect(packedDifference(tree(manifest), tree(added))).toEqual(["package.json"])
    expect(
      packedDifference(
        tree(manifest),
        tree({ ...manifest, peerDependencies: { ...manifest.peerDependencies, react: "^20" } }),
      ),
    ).toEqual(["package.json"])
    const extra = tree(manifest)
    write(extra, { "src/more.ts": "export {}\n" })
    expect(packedDifference(tree(manifest), extra)).toEqual(["src/more.ts"])
    expect(packedDifference(extra, tree(manifest))).toEqual(["src/more.ts"])
  })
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

test("nextVersion follows the rows of the version table", () => {
  expect(nextVersion("0.0.3", { breaking: false, feat: false })).toBe("0.0.4")
  expect(nextVersion("0.0.3", { breaking: false, feat: true })).toBe("0.0.4")
  expect(nextVersion("0.0.3", { breaking: true, feat: true })).toBe("0.1.0")
  expect(nextVersion("0.3.2", { breaking: true, feat: false })).toBe("0.4.0")
  expect(nextVersion("1.2.3", { breaking: false, feat: true })).toBe("1.3.0")
  expect(nextVersion("1.2.3", { breaking: false, feat: false })).toBe("1.2.4")
  expect(nextVersion("1.2.3", { breaking: true, feat: false })).toBe("2.0.0")
})

test("breakNeeds asks for a minor below 1.0 and a major from 1.0", () => {
  expect(breakNeeds("0.0.10", "0.0.9")).toEqual({ kind: "patch", next: "0.1.0" })
  expect(breakNeeds("0.1.0", "0.0.9")).toBeUndefined()
  expect(breakNeeds("1.4.1", "1.4.0")).toEqual({ kind: "patch", next: "2.0.0" })
  expect(breakNeeds("1.5.0", "1.4.0")).toEqual({ kind: "minor", next: "2.0.0" })
  expect(breakNeeds("2.0.0", "1.4.0")).toBeUndefined()
})

test("peerOrder puts a peer before the package that names it, and stops at a cycle", () => {
  expect(
    peerOrder([
      { name: "@hamur/fumadocs", peers: ["@hamur/adapter-react", "hamur"] },
      { name: "@hamur/adapter-react", peers: ["hamur"] },
      { name: "@hamur/icon", peers: ["hamur"] },
    ]),
  ).toEqual(["@hamur/adapter-react", "@hamur/fumadocs", "@hamur/icon"])
  expect(() =>
    peerOrder([
      { name: "@hamur/a", peers: ["@hamur/b"] },
      { name: "@hamur/b", peers: ["@hamur/a"] },
    ]),
  ).toThrow("The first-party peers of the independent packages form a cycle: @hamur/a → @hamur/b → @hamur/a")
})

test("a package's commits start after the commit that set its version, and a commit to its tests alone does not count", async () => {
  const root = folder({ "packages/icon/package.json": json({ name: "@hamur/icon", version: "0.0.3" }) })
  git(root, "init", "-q", "-b", "main")
  git(root, "add", ".")
  git(root, "commit", "-q", "-m", "chore: release v0.0.3")
  write(root, { "packages/icon/src/index.test.ts": "test\n" })
  git(root, "add", ".")
  git(root, "commit", "-q", "-m", "feat(icon)!: only a test")
  write(root, { "packages/icon/src/index.ts": "export const a = 1\n" })
  git(root, "add", ".")
  git(root, "commit", "-q", "-m", "fix(icon): a fix")
  const commits = await packageCommits(root, "icon")
  expect(commits.map((commit) => commit.subject)).toEqual(["fix(icon): a fix"])
  expect(nextVersion("0.0.3", { breaking: commits.some((c) => c.breaking.length > 0), feat: false })).toBe("0.0.4")
})

test("moveExamples moves each ^ range of a released first-party package in the examples, the samples and bun.lock, and nothing else", () => {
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
        "@hamur/same": "^0.0.2",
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
      "version": "0.0.2",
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
    "examples/site/package.json": manifest({ "@hamur/same": "^0.0.2", hamur: "^0.0.2", react: "^0.0.2" }),
    "examples/linked/package.json": manifest(
      { hamur: "workspace:*", "@hamur/adapter-ui": "^0.0.2" },
      "devDependencies",
    ),
    "apps/web/samples/modules/package.json": manifest({ hamur: "^0.0.2" }, "peerDependencies"),
    "bun.lock": lock("0.0.2", "^0.0.2"),
  })
  const versions = new Map([
    ["hamur", "0.0.3"],
    ["@hamur/same", "0.0.2"],
  ])
  const written = moveExamples(root, versions, new Set(["hamur"]))
  expect(written.map((file) => relativePath(root, file))).toEqual([
    "examples/site/package.json",
    "apps/web/samples/modules/package.json",
    "bun.lock",
  ])
  const read = (file: string) => JSON.parse(readFileSync(join(root, file), "utf8"))
  expect(read("examples/site/package.json").dependencies).toEqual({
    "@hamur/same": "^0.0.2",
    hamur: "^0.0.3",
    react: "^0.0.2",
  })
  expect(read("examples/linked/package.json").devDependencies).toEqual({
    "@hamur/adapter-ui": "^0.0.2",
    hamur: "workspace:*",
  })
  expect(read("apps/web/samples/modules/package.json").peerDependencies).toEqual({ hamur: "^0.0.3" })
  expect(readFileSync(join(root, "bun.lock"), "utf8")).toBe(lock("0.0.3", "^0.0.3"))
  expect(moveExamples(root, versions, new Set(["hamur"]))).toEqual([])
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

  function lines(log: ReturnType<typeof spyOn>): string[] {
    return log.mock.calls
      .map((call: unknown[]) => String(call[0]))
      .filter((line: string) => /^(?:hamur|@hamur\/\S+) \S+ (?:→|\(|unchanged)/.test(line))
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

  const manifestOf = (name: string) =>
    JSON.parse(readFileSync(join(root, "dist-publish", name, "package.json"), "utf8"))
  const options = (version: string) => ({ root, version, docs, dryRun: true, skipGit: true, skipChecks: true })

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

    docs = folder({ "getting-started.md": "# Getting started\n" })
    root = folder({
      "tsconfig/core.json": json({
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
      }),
      "packages/hamur/package.json": json({
        name: "hamur",
        version: "0.0.2",
        type: "module",
        license: "MIT",
        exports: { ".": "./src/index.ts", "./server/internal": "./src/server/internal.ts" },
      }),
      "packages/hamur/src/index.ts": "export const version = 1\n",
      "packages/hamur/src/server/internal.ts": "export const secret = 2\n",
      "packages/mod/package.json": json({
        name: "@hamur/mod",
        version: "0.0.2",
        type: "module",
        license: "MIT",
        exports: { ".": "./src/index.ts" },
        peerDependencies: { hamur: "workspace:*" },
      }),
      "packages/mod/src/index.ts": 'import { secret } from "hamur/server/internal"\nexport const x = secret\n',
      ...Object.fromEntries(
        [
          ["free", "0.0.2"],
          ["fresh", "0.0.1"],
          ["same", "0.0.2"],
        ].flatMap(([dir, version]) => [
          [
            `packages/${dir}/package.json`,
            json({
              name: `@hamur/${dir}`,
              version,
              type: "module",
              license: "MIT",
              exports: { ".": "./src/index.ts" },
              peerDependencies: { hamur: "workspace:*" },
            }),
          ],
          [`packages/${dir}/src/index.ts`, `export const ${dir} = 1\n`],
        ]),
      ),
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
      { name: "@hamur/mod", version: "0.0.2", exports: { ".": "./src/index.ts" } },
      { "src/index.ts": "export const x = 1\n" },
    )
    await stub(
      {
        name: "@hamur/free",
        version: "0.0.2",
        exports: { ".": "./src/index.ts" },
        peerDependencies: { hamur: "^0.0.2" },
      },
      { "src/index.ts": "export const free = 1\n" },
    )
  }, 60_000)

  afterAll(async () => {
    if (before === undefined) delete process.env.npm_config_registry
    else process.env.npm_config_registry = before
    await server?.stop(true)
  })

  test("each package gets its kind and its version, and the lines say why", async () => {
    const { value, lines } = await quietly(() => release(options("0.0.3")))
    expect(lines).toEqual([
      "@hamur/free 0.0.2 → 0.0.3 (its peer hamur ^0.0.2 does not accept 0.0.3)",
      "@hamur/fresh 0.0.1 (first release)",
      "hamur 0.0.2 → 0.0.3",
      "@hamur/mod 0.0.2 → 0.0.3 (imports hamur/server/internal)",
      "@hamur/same 0.0.2 (first release)",
    ])
    expect(value.map((dir) => basename(dir))).toEqual(["free", "fresh", "hamur", "mod", "same"])
    expect(manifestOf("mod")).toMatchObject({ version: "0.0.3", peerDependencies: { hamur: "0.0.3" } })
    expect(manifestOf("free")).toMatchObject({ version: "0.0.3", peerDependencies: { hamur: ">=0.0.3 <0.1.0" } })
    expect(manifestOf("fresh")).toMatchObject({ version: "0.0.1", peerDependencies: { hamur: ">=0.0.3 <0.1.0" } })
    expect(JSON.parse(readFileSync(join(root, "packages/free/package.json"), "utf8")).version).toBe("0.0.2")
    await publish(join(root, "dist-publish/same"))
  }, 180_000)

  test("a package whose packed files are those of its npm latest, and whose peers still hold, is not built into dist-publish", async () => {
    const { value, lines } = await quietly(() => release(options("0.0.4")))
    expect(lines).toContain("@hamur/same 0.0.2 unchanged")
    expect(value.map((dir) => basename(dir))).not.toContain("same")
    expect(readdirSync(join(root, "dist-publish"))).not.toContain("same")
  }, 180_000)

  test("a published package whose range accepts the release and that imports a removed path stops a patch; a range that excludes a minor passes", async () => {
    const dir = join(root, "packages/user")
    write(root, {
      "packages/user/package.json": json({
        name: "@hamur/user",
        version: "0.0.1",
        type: "module",
        license: "MIT",
        exports: { ".": "./src/index.ts" },
        peerDependencies: { hamur: "workspace:*" },
      }),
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
    try {
      await publishUser(">=0.0.2")
      await expect(quietly(() => release({ ...options("0.0.3"), only: ["hamur"] }))).rejects.toThrow(
        "@hamur/user 0.0.1 accepts hamur 0.0.3 and imports hamur/server/gone, which hamur 0.0.3 does not export; keep the path, or release the package again with a range that excludes hamur 0.0.3",
      )
      await publishUser(">=0.0.2 <0.1.0")
      await quietly(() => release({ ...options("0.1.0"), only: ["hamur"] }))
      await expect(quietly(() => release({ ...options("0.0.3"), only: ["hamur"] }))).rejects.toThrow(
        "@hamur/user 0.0.1 accepts hamur 0.0.3 and imports hamur/server/gone",
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
      registry.delete("@hamur/user")
    }
  }, 180_000)

  test("the checkout and npm must agree, and hamur must be newer than its npm latest", async () => {
    const file = join(root, "packages/free/package.json")
    const text = readFileSync(file, "utf8")
    try {
      writeFileSync(file, text.replace('"version": "0.0.2"', '"version": "0.0.5"'))
      await expect(release(options("0.0.3"))).rejects.toThrow(
        "@hamur/free 0.0.5 in packages/free/package.json is not on npm; finish the release that set it (run the release workflow of its tag again) first",
      )
      await stub(
        {
          name: "@hamur/free",
          version: "0.0.6",
          exports: { ".": "./src/index.ts" },
          peerDependencies: { hamur: "^0.0.2" },
        },
        { "src/index.ts": "export const free = 1\n" },
      )
      writeFileSync(file, text)
      await expect(release(options("0.0.3"))).rejects.toThrow(
        "@hamur/free is 0.0.2 in packages/free/package.json and 0.0.6 on npm; they must agree before a release",
      )
    } finally {
      writeFileSync(file, text)
      registry.set("@hamur/free", registry.get("@hamur/free")!.slice(0, 1))
    }
    await expect(release(options("0.0.2"))).rejects.toThrow(
      "hamur 0.0.2 is not newer than 0.0.2, the latest hamur on npm",
    )
  }, 60_000)

  test("a patch over a breaking commit of a core-versioned package is refused, and the same release as a minor passes", async () => {
    write(root, {
      "packages/mod/src/index.ts": 'import { secret } from "hamur/server/internal"\nexport const x = secret, y = 2\n',
    })
    git(root, "add", ".")
    git(root, "commit", "-q", "-m", "feat(mod)!: add y in place of the default")
    const sha = git(root, "rev-parse", "--short=7", "HEAD")
    await expect(quietly(() => release(options("0.0.3")))).rejects.toThrow(
      `hamur 0.0.3 is a patch release, but @hamur/mod has a breaking change (${sha} feat(mod)!: add y in place of the default); release 0.1.0`,
    )
    expect(JSON.parse(readFileSync(join(root, "packages/mod/package.json"), "utf8")).version).toBe("0.0.2")
    const { lines } = await quietly(() => release(options("0.1.0")))
    expect(lines).toContain("@hamur/mod 0.0.2 → 0.1.0 (imports hamur/server/internal)")
  }, 180_000)

  test("a release moves the examples and bun.lock to the new versions and lists them in its git add line", async () => {
    const lock = (version: string) => `{
  "lockfileVersion": 2,
  "workspaces": {
    "examples/site": {
      "name": "site",
      "dependencies": {
        "@hamur/mod": "^${version}",
        "hamur": "^${version}",
        "react": "^0.0.2",
      },
    },
    "packages/hamur": {
      "name": "hamur",
      "version": "${version}",
    },
    "packages/mod": {
      "name": "@hamur/mod",
      "version": "${version}",
    },
  },
}
`
    write(root, {
      "examples/site/package.json": json({
        name: "site",
        dependencies: { "@hamur/mod": "^0.0.2", hamur: "^0.0.2", react: "^0.0.2" },
      }),
      "bun.lock": lock("0.0.2"),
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
      const site = JSON.parse(readFileSync(join(root, "examples/site/package.json"), "utf8"))
      expect(site.dependencies).toEqual({ "@hamur/mod": "^0.1.0", hamur: "^0.1.0", react: "^0.0.2" })
      expect(readFileSync(join(root, "bun.lock"), "utf8")).toBe(lock("0.1.0"))
      const add = printed.find((line) => line.startsWith("  git add "))!
      expect(add.split(" ")).toEqual(expect.arrayContaining(["examples/site/package.json", "bun.lock"]))
    } finally {
      git(root, "checkout", "--", ".")
      rmSync(join(root, "CHANGELOG.md"), { force: true })
    }
  }, 180_000)

  test("--tag builds the packages whose version the tag changed, makes no request, and checks the tag and the internal entries", async () => {
    git(root, "tag", "v0.0.2")
    for (const dir of ["hamur", "mod"]) {
      const file = join(root, "packages", dir, "package.json")
      writeFileSync(file, readFileSync(file, "utf8").replace('"version": "0.0.2"', '"version": "0.0.3"'))
    }
    git(root, "commit", "-q", "-am", "chore: release v0.0.3")
    git(root, "tag", "v0.0.3")
    await stub(
      { name: "hamur", version: "0.0.3", exports: { ".": "./src/index.ts" } },
      { "src/index.ts": "export const version = 1\n" },
    )
    requests.length = 0
    const { value } = await quietly(() => releaseTag(root, "v0.0.3", docs))
    expect(value.map((dir) => basename(dir))).toEqual(["hamur", "mod"])
    expect(readdirSync(join(root, "dist-publish")).sort()).toEqual(["hamur", "mod"])
    expect(manifestOf("mod").peerDependencies).toEqual({ hamur: "0.0.3" })
    expect(requests).toEqual([])

    await expect(releaseTag(root, "v0.0.4", docs)).rejects.toThrow(
      "The tag is v0.0.4 and hamur is 0.0.3 in packages/hamur/package.json",
    )
    for (const [dir, from, to] of [
      ["hamur", "0.0.3", "0.0.4"],
      ["mod", "0.0.3", "0.0.5"],
    ] as const) {
      const file = join(root, "packages", dir, "package.json")
      writeFileSync(file, readFileSync(file, "utf8").replace(`"version": "${from}"`, `"version": "${to}"`))
    }
    git(root, "commit", "-q", "-am", "chore: release v0.0.4")
    git(root, "tag", "v0.0.4")
    await expect(quietly(() => releaseTag(root, "v0.0.4", docs))).rejects.toThrow(
      "@hamur/mod 0.0.5 imports hamur/server/internal and hamur is 0.0.4; it must be released at hamur's version",
    )
  }, 180_000)

  test("--rehearse builds the release the commit sets while no tag names it, and the next patch once one does", async () => {
    const stdout = spyOn(process.stdout, "write").mockImplementation(() => true)
    const log = spyOn(console, "log").mockImplementation(() => {})
    try {
      await expect(rehearse(root)).rejects.toThrow(
        "hamur 0.0.4 in packages/hamur/package.json is not on npm; finish the release that set it (run the release workflow of its tag again) first",
      )
      git(root, "tag", "-d", "v0.0.4")
      writeFileSync(
        join(root, "packages/mod/package.json"),
        readFileSync(join(root, "packages/mod/package.json"), "utf8").replace(
          '"version": "0.0.5"',
          '"version": "0.0.4"',
        ),
      )
      git(root, "commit", "-q", "-a", "--amend", "--no-edit")
      requests.length = 0
      const dirs = await rehearse(root, docs)
      expect(dirs.map((dir) => basename(dir))).toEqual(["hamur", "mod"])
      expect(manifestOf("hamur").version).toBe("0.0.4")
      expect(manifestOf("mod")).toMatchObject({ version: "0.0.4", peerDependencies: { hamur: "0.0.4" } })
      expect(requests).toEqual([])
    } finally {
      stdout.mockRestore()
      log.mockRestore()
    }
  }, 180_000)
})
