import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

const REPO = join(import.meta.dir, "../../../..")
const SRC = join(REPO, "packages/hamur/src")
let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-report-types-"))
  const base = await Bun.file(join(REPO, "tsconfig/base.json")).json()
  await Bun.write(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        ...base.compilerOptions,
        typeRoots: [join(REPO, "node_modules/@types")],
        paths: { hamur: [join(SRC, "index.ts")], "hamur/*": [join(SRC, "*/index.ts")] },
      },
      include: ["check.ts"],
    }),
  )
})
afterAll(() => rm(dir, { recursive: true, force: true }))

test("BuildReport is exported from hamur with its documented shape", async () => {
  await Bun.write(
    join(dir, "check.ts"),
    `import type { BuildReport } from "hamur";
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const same = <A, B>(_ok: Equal<A, B>) => {};
same<BuildReport, {
  routes: Array<{ path: string; name?: string; mode: "script-free" | "spa" | "prerendered" | "cached" | "request"; hydrate: "full" | "islands"; firstLoad: { bytes: number; gzip: number; files: string[] }; scripts?: string[]; navigation?: { bytes: number; gzip: number; files: string[] }; serverModule: boolean }>;
  server: Array<{ path: string; methods: string[] }>;
  audit: { baseURL: string; buildAssetsDir: string; origins: string[]; cdnURL?: string; densities: number[]; quality?: number; inlineStyles: number; firstLoad?: number; cache: Array<{ pattern: string; value: string | false }>; caseSensitive?: false; rules?: string[] };
  phases: Record<"scan" | "checks" | "cache" | "client" | "server" | "store" | "prerender" | "trim" | "output", { start: number; ms: number }>;
  cache: "off" | "miss" | "hit";
}>(true);
`,
  )
  const proc = Bun.spawn([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", dir], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  expect(stdout + stderr).toBe("")
  expect(code).toBe(0)
}, 60_000)
