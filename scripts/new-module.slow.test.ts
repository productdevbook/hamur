import { afterEach, expect, test } from "bun:test"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkApiDocs } from "./check-api-docs.ts"
import { checkDeps } from "./check-deps.ts"
import { checkEsm } from "./check-esm.ts"
import { LIBRARIES, newModule } from "./new-module.ts"
import { declarationPasses } from "./release.ts"

const repo = join(import.meta.dir, "..")
const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

/** Symlinks every entry of `from` into `to` except the names `own` accepts, which the caller makes real. */
function mirror(from: string, to: string, own: (name: string) => boolean = () => false): void {
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    if (name === ".git" || own(name)) continue
    symlinkSync(join(from, name), join(to, name))
  }
}

/** A root the gates and `tsc -b` run in: it shares the repo's files and owns only what `newModule` edits. */
function tempRoot(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "hamur-new-module-")))
  roots.push(root)
  mirror(repo, root, (name) => ["packages", "apps", "node_modules", "tsconfig"].includes(name))
  cpSync(join(repo, "tsconfig"), join(root, "tsconfig"), { recursive: true })
  mirror(join(repo, "packages"), join(root, "packages"))
  mirror(join(repo, "node_modules"), join(root, "node_modules"), (name) => name === ".cache")
  mirror(join(repo, "apps"), join(root, "apps"), (name) => name === "web")
  mirror(join(repo, "apps/web"), join(root, "apps/web"), (name) => name === "content")
  mirror(join(repo, "apps/web/content"), join(root, "apps/web/content"), (name) => name === "14-api-reference")
  mirror(join(repo, "apps/web/content/14-api-reference"), join(root, "apps/web/content/14-api-reference"))
  return root
}

async function run(command: string[], cwd: string): Promise<{ code: number; output: string }> {
  const proc = Bun.spawn(command, { cwd, stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { code, output: stdout + stderr }
}

// A compile build running in another test worker keeps a `.bun-build` file in this working directory until Bun renames it into place, and a fuzz test its input in `.in-flight.json`.
const status = async () =>
  (await run(["git", "status", "--porcelain", "--untracked-files=all"], repo)).output
    .split("\n")
    .filter((line) => !/^\?\? (?:\.[0-9a-f]+-\d+\.bun-build|tests\/fuzz\/corpus\/.*\.in-flight\.json)$/.test(line))
    .join("\n")

test("new-module.ts writes packages that pass the gates with no other edit", async () => {
  const before = await status()
  const root = tempRoot()
  newModule(root, "demo")
  newModule(root, "demo-server", { serverOnly: true })

  const full = JSON.parse(readFileSync(join(root, "packages/demo/package.json"), "utf8"))
  expect(full.version).toBe(JSON.parse(readFileSync(join(repo, "packages/hamur/package.json"), "utf8")).version)
  expect(Object.keys(full.exports)).toEqual([".", "./server", ...LIBRARIES.map((library) => `./${library}`)])
  expect(full.dependencies).toBeUndefined()
  expect(full.type).toBe("module")
  const serverOnly = JSON.parse(readFileSync(join(root, "packages/demo-server/package.json"), "utf8"))
  expect(Object.keys(serverOnly.exports)).toEqual([".", "./server"])
  expect(serverOnly.peerDependencies).toEqual({ hamur: "workspace:*" })
  expect(existsSync(join(root, "packages/demo-server/src/adapters"))).toBe(false)
  for (const name of ["demo", "demo-server"]) {
    const readme = readFileSync(join(root, "packages", name, "README.md"), "utf8")
    expect(readme).toContain("## Install")
    expect(readme).toContain("## Docs")
    for (const pass of declarationPasses(root, join(root, "packages", name), false))
      expect(existsSync(join(root, pass.base)), `${name} ${pass.base}`).toBe(true)
  }

  expect([...checkDeps(root), ...checkEsm(root), ...checkApiDocs(root)]).toEqual([])
  // Each project keeps the entries `newModule` added: the rest of the repository is `bun run typecheck`'s.
  const configs = ["core", ...LIBRARIES].map((name) => {
    const path = join(root, `tsconfig/${name}.json`)
    const config = JSON.parse(readFileSync(path, "utf8")) as { include: string[] }
    const include = config.include.filter((entry) => /\/packages\/demo(?:-server)?\//.test(entry))
    expect(include, name).toHaveLength(name === "core" ? 2 : 1)
    writeFileSync(path, JSON.stringify({ ...config, include }))
    return path
  })
  const tsc = await run([join(repo, "node_modules/.bin/tsc"), "-b", ...configs], root)
  expect(tsc.output).toBe("")
  for (const name of ["demo", "demo-server"]) {
    mkdirSync(join(root, "packages", name, "node_modules"), { recursive: true })
    symlinkSync("../../hamur", join(root, "packages", name, "node_modules/hamur"))
  }
  const tests = await run(["bun", "test", "packages/demo/", "packages/demo-server/"], root)
  expect(tests.output).toContain("2 pass")
  expect(tests.code).toBe(0)
  expect(await status()).toBe(before)
}, 300_000)

test("a second run with the same name fails", () => {
  const root = tempRoot()
  newModule(root, "demo")
  expect(() => newModule(root, "demo")).toThrow("packages/demo already exists")
  expect(() => newModule(root, "hamur")).toThrow("not a module name")
  expect(() => newModule(root, "Bad_Name")).toThrow("not a module name")
})

test("a module package with a dependencies entry fails check:deps naming the package", () => {
  const root = tempRoot()
  newModule(root, "demo")
  const file = join(root, "packages/demo/package.json")
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), dependencies: { left: "1.0.0" } }))
  const violations = checkDeps(root)
  expect(violations.map((v) => v.file)).toEqual(["packages/demo/package.json"])
  expect(violations[0]!.detail).toContain("dependencies must be empty (left)")
})
