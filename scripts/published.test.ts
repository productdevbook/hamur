import { afterAll, beforeAll, expect, test } from "bun:test"
import { existsSync, mkdirSync, readdirSync, utimesSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { layPackages, modulesOf, pruneUnused, takeLock } from "./published.ts"

let root: string

const PACKAGES: Record<string, { peers: string[]; files: Record<string, string>; exports: Record<string, string> }> = {
  store: {
    peers: [],
    files: {
      "src/state.ts":
        "let current: string | undefined\nexport const set = (value: string) => void (current = value)\nexport const get = () => current\n",
      "src/index.ts": 'export { set } from "./state.ts"\n',
      "src/read.ts": 'export { get } from "./state.ts"\n',
    },
    exports: { ".": "./src/index.ts", "./read": "./src/read.ts" },
  },
  writer: {
    peers: ["@hamur/store"],
    files: { "src/index.ts": 'import { set } from "@hamur/store"\nexport const install = () => set("written")\n' },
    exports: { ".": "./src/index.ts" },
  },
  outer: {
    peers: ["@hamur/writer"],
    files: { "src/index.ts": 'export { install } from "@hamur/writer"\n' },
    exports: { ".": "./src/index.ts" },
  },
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-published-"))
  const workspace = join(root, "packages/node_modules/@hamur")
  const published = join(root, "node_modules/@hamur")
  await mkdir(workspace, { recursive: true })
  const packages = []
  for (const [name, { peers, files, exports }] of Object.entries(PACKAGES)) {
    const dir = join(root, "packages", name)
    const out = join(published, name)
    const pkg = {
      name: `@hamur/${name}`,
      type: "module",
      exports,
      peerDependencies: Object.fromEntries(peers.map((peer) => [peer, "workspace:*"])),
    }
    for (const [file, text] of Object.entries(files)) await Bun.write(join(dir, file), text)
    await Bun.write(join(dir, "package.json"), JSON.stringify(pkg))
    await symlink(dir, join(workspace, name))
    await mkdir(out, { recursive: true })
    packages.push({ dir, out, pkg })
  }
  await layPackages(packages, new Map([[join(root, "packages/store"), new Map()]]))
  await Bun.write(
    join(root, "app.ts"),
    'import { install } from "@hamur/outer"\nimport { get } from "@hamur/store/read"\ninstall()\nconsole.log(get())\n',
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

const ago = (path: string, ms: number) => {
  const time = new Date(Date.now() - ms)
  utimesSync(path, time, time)
}
const DAY = 24 * 60 * 60_000

test("a build removes only the builds no command asked for in days, not one another command runs on", () => {
  const cache = join(root, "cache")
  const [running, asked, unused] = ["0".repeat(16), "1".repeat(16), "2".repeat(16)]
  for (const hash of [running, asked, unused]) mkdirSync(join(cache, hash, "node_modules"), { recursive: true })
  mkdirSync(join(cache, `${unused}.lock`))
  ago(join(cache, running), DAY)
  for (const old of [asked, unused, `${unused}.lock`]) ago(join(cache, old), 4 * DAY)
  expect(modulesOf(join(cache, asked))).toBe(join(cache, asked, "node_modules"))
  expect(modulesOf(join(cache, "3".repeat(16)))).toBeUndefined()
  pruneUnused(cache)
  expect(readdirSync(cache).sort()).toEqual([running, asked, `${unused}.lock`])
})

test("the build lock is waited for while it exists, and any other error is thrown with its path", () => {
  const lock = join(root, "build.lock")
  expect(takeLock(lock)).toBe(true)
  expect(takeLock(lock)).toBe(false)
  ago(lock, 16 * 60_000)
  expect(takeLock(lock)).toBe(false)
  expect(existsSync(lock)).toBe(false)
  expect(takeLock(lock)).toBe(true)
  const unreachable = join(root, "missing", "build.lock")
  expect(() => takeLock(unreachable)).toThrow(unreachable)
})

test.each(["bun", "node"] as const)(
  "on %s a package reads what another one set in a package whose sources are copied",
  async (target) => {
    const outdir = join(root, `out-${target}`)
    const result = await Bun.build({
      entrypoints: [join(root, "app.ts")],
      outdir,
      target,
      format: "esm",
      splitting: true,
      naming: "[name].mjs",
    })
    expect(result.success).toBe(true)
    const child = Bun.spawn([target, join(outdir, "app.mjs")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ out: out.trim(), err, code }).toEqual({ out: "written", err: "", code: 0 })
  },
)
