import { afterAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { buildHamur, createDevServer, loadHamur, previewHamur } from "../packages/hamur/src/kit/index.ts"
import { ConfigError } from "../packages/hamur/src/config/errors.ts"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { posix } from "./utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/app-react")
const roots: string[] = []
afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
})

async function outputFiles(root: string): Promise<string[]> {
  const dir = join(root, ".output")
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => posix(relative(dir, join(entry.parentPath, entry.name))))
    .sort()
}

async function fixtureCopy(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-programmatic-"))
  roots.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|generated)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

let built: string | undefined

/** `hamur build` sets `NODE_ENV=production` before it loads; the API leaves that to its caller, so this test does it too. */
async function inProduction<T>(run: () => Promise<T>): Promise<T> {
  const previous = process.env.NODE_ENV
  process.env.NODE_ENV = "production"
  try {
    return await run()
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous
  }
}

/** Bun names a server chunk by a hash that differs between two builds of the same app; the count and every other name must match. */
const withChunkHashes = (files: string[]) =>
  files
    .map((file) => file.replace(/^server\/chunks\/(_?)[0-9a-z]+(\.mjs(?:\.map)?)$/, "server/chunks/$1<hash>$2"))
    .sort()

test("buildHamur(await loadHamur({ rootDir })) writes the same files under .output/ as hamur build, server chunk names being content hashes", async () => {
  const root = await fixtureCopy()
  const cli = track(
    Bun.spawn([process.execPath, CLI, "build", root], {
      env: cliEnv(),
      cwd: process.cwd(),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(cli.stdout).text(),
    new Response(cli.stderr).text(),
    cli.exited,
  ])
  if (code !== 0) throw new Error("hamur build exited with " + code + "\n" + stdout + stderr)
  const fromCli = await outputFiles(root)
  expect(fromCli).toContain("hamur.json")
  expect(fromCli).toContain("report.json")

  await rm(join(root, ".output"), { recursive: true, force: true })
  const outputs = await inProduction(async () => buildHamur(await loadHamur({ rootDir: root })))
  expect(outputs.client.success).toBe(true)
  expect(await readFile(join(root, ".output/report.json"), "utf8")).toBe(`${JSON.stringify(outputs.report, null, 2)}\n`)
  expect(withChunkHashes(await outputFiles(root))).toEqual(withChunkHashes(fromCli))
  built = root
}, 120_000)

test("previewHamur serves the last build, close() frees its port, and a preview after a rebuild serves the new build", async () => {
  if (!built) throw new Error("the build test did not run")
  const root = built
  const stamp = (text: string) =>
    writeFile(
      join(root, "app/pages/stamp.tsx"),
      "export default function Stamp() {\n  return <p>" + text + "</p>;\n}\n",
    )
  const previewed = async () => {
    const server = await previewHamur({ rootDir: root, port: 0, host: "127.0.0.1" })
    try {
      const home = await fetch(server.url, { headers: { accept: "text/html" } })
      expect(home.status).toBe(200)
      await home.text()
      return {
        url: server.url,
        page: await (await fetch(new URL("stamp", server.url), { headers: { accept: "text/html" } })).text(),
      }
    } finally {
      await server.close()
    }
  }
  await stamp("stamp one")
  await inProduction(async () => buildHamur(await loadHamur({ rootDir: root })))
  const first = await previewed()
  expect(first.page).toContain("stamp one")
  expect(
    await fetch(first.url).then(
      () => "answered",
      () => "refused",
    ),
  ).toBe("refused")
  await stamp("stamp two")
  await inProduction(async () => buildHamur(await loadHamur({ rootDir: root })))
  const second = await previewed()
  expect(second.page).toContain("stamp two")
  expect(second.page).not.toContain("stamp one")
}, 180_000)

/** Pids other than this one whose environment carries the marker: the supervisor's runner and every SSR process it started. */
async function marked(marker: string): Promise<number[]> {
  const found: number[] = []
  for (const entry of await readdir("/proc")) {
    if (!/^\d+$/.test(entry) || Number(entry) === process.pid) continue
    const environ = await readFile(`/proc/${entry}/environ`, "latin1").catch(() => "")
    if (environ.split("\0").includes("HAMUR_TEST_MARKER=" + marker)) found.push(Number(entry))
  }
  return found
}

async function until(
  read: () => Promise<number[]>,
  done: (pids: number[]) => boolean,
  what: string,
  ms: number,
): Promise<number[]> {
  const end = Date.now() + ms
  let last: number[] = []
  while (Date.now() < end) {
    last = await read()
    if (done(last)) return last
    await Bun.sleep(100)
  }
  throw new Error("Timed out waiting for " + what + "; pids " + JSON.stringify(last))
}

const linux = existsSync("/proc/self/environ")

async function devApp(name: string, config: string, files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-programmatic-" + name + "-"))
  roots.push(root)
  await mkdir(join(root, "app/pages"), { recursive: true })
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "programmatic-" + name, type: "module" }))
  await writeFile(join(root, "hamur.config.ts"), config)
  await writeFile(
    join(root, "app/pages/index.ts"),
    'export default function Home(): string {\n  return "<h1>home</h1>";\n}\n',
  )
  for (const [file, text] of Object.entries(files)) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), text)
  }
  await linkPackages(root)
  return root
}

/** Runs `start` with the marker in the environment the dev supervisor hands its runner, so every process it starts carries it. */
async function withMarker<T>(start: () => Promise<T>): Promise<{ marker: string; value: T }> {
  const marker = process.pid + "-" + Math.random().toString(36).slice(2)
  const previous = process.env.HAMUR_TEST_MARKER
  process.env.HAMUR_TEST_MARKER = marker
  try {
    return { marker, value: await start() }
  } finally {
    if (previous === undefined) delete process.env.HAMUR_TEST_MARKER
    else process.env.HAMUR_TEST_MARKER = previous
  }
}

async function noneLeft(marker: string): Promise<void> {
  if (!linux) return
  try {
    await until(
      () => marked(marker),
      (pids) => pids.length === 0,
      "every process of the dev server to exit",
      5_000,
    )
  } finally {
    for (const pid of await marked(marker)) process.kill(pid, "SIGKILL")
  }
}

test("createDevServer({ port: 0 }) answers / with 200, and close() leaves no SSR process and no open port", async () => {
  const root = await devApp(
    "dev",
    "import { defineConfig } from " + DEFINE_CONFIG + '\nexport default defineConfig(() => ({ framework: "html" }));\n',
  )
  const { marker, value: server } = await withMarker(() => createDevServer({ rootDir: root, port: 0 }))
  try {
    expect(server.url).toMatch(/^http:\/\/localhost:\d+\/$/)
    const response = await fetch(server.url, { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>home</h1>")
    if (linux) expect((await marked(marker)).length).toBeGreaterThanOrEqual(2)
  } finally {
    await server.close()
  }
  await noneLeft(marker)
  expect(
    await fetch(server.url).then(
      () => "answered",
      () => "refused",
    ),
  ).toBe("refused")
}, 90_000)

test("a close hook that throws still leaves no process and no open port, and two closes run it once", async () => {
  const config = [
    'import { appendFileSync } from "node:fs";',
    'import { join } from "node:path";',
    "",
    "import { defineConfig } from " + DEFINE_CONFIG + "\nexport default defineConfig(() => ({",
    '  framework: "html",',
    "  hooks: {",
    "    close() {",
    '      appendFileSync(join(import.meta.dir, "closed.txt"), "close\\n");',
    '      throw new Error("close boom");',
    "    },",
    "  },",
    "}));",
    "",
  ].join("\n")
  const root = await devApp("close-hook", config)
  const { marker, value: server } = await withMarker(() => createDevServer({ rootDir: root, port: 0 }))
  try {
    expect((await fetch(server.url, { headers: { accept: "text/html" } })).status).toBe(200)
  } finally {
    await Promise.all([server.close(), server.close()])
    await server.close()
  }
  await noneLeft(marker)
  expect(
    await fetch(server.url).then(
      () => "answered",
      () => "refused",
    ),
  ).toBe("refused")
  expect(await readFile(join(root, "closed.txt"), "utf8")).toBe("close\n")
}, 90_000)

test("createDevServer rejects with the startup error's message", async () => {
  const root = await devApp(
    "fail",
    "import { defineConfig } from " + DEFINE_CONFIG + '\nexport default defineConfig(() => ({ framework: "html" }));\n',
  )
  const busy = Bun.serve({ port: 0, fetch: () => new Response() })
  try {
    await expect(createDevServer({ rootDir: root, port: busy.port })).rejects.toThrow(
      "Port " + busy.port + " is in use; pick another with --port",
    )
  } finally {
    await busy.stop(true)
  }
}, 90_000)

test("createDevServer rejects with the ConfigError of a config that does not load, its code and text kept", async () => {
  const root = await devApp("broken-config", "export default {{{\n")
  const error = await createDevServer({ rootDir: root, port: 0 }).catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(ConfigError)
  const { code, text, message } = error as ConfigError
  expect(code).toBe("HAMUR_E0014")
  expect(text).toStartWith("Cannot load hamur.config.ts:")
  expect(message).toContain(`${code} ${text}`)
}, 90_000)

test("a start that fails after a restart requested before the first ready rejects createDevServer instead of waiting for a save", async () => {
  const module = [
    'import { existsSync, writeFileSync } from "node:fs";',
    'import { join } from "node:path";',
    'import { defineModule } from "hamur/kit";',
    "",
    'const seen = join(import.meta.dir, "seen.txt");',
    "",
    "export default defineModule({",
    '  meta: { name: "twice" },',
    "  async setup(_options, hamur) {",
    '    if (existsSync(seen)) throw new Error("second start failed");',
    '    writeFileSync(seen, "");',
    '    await hamur.hooks.callHook("restart");',
    "  },",
    "});",
    "",
  ].join("\n")
  const root = await devApp(
    "restart-fail",
    'import twice from "./modules/twice.ts";\nimport { defineConfig } from ' +
      DEFINE_CONFIG +
      '\nexport default defineConfig(() => ({ framework: "html", use: [twice()] }));\n',
    { "modules/twice.ts": module },
  )
  const { marker, value: started } = await withMarker(async () =>
    createDevServer({ rootDir: root, port: 0 }).then(
      () => "served",
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    ),
  )
  expect(started).toContain("second start failed")
  expect(existsSync(join(root, "modules/seen.txt"))).toBe(true)
  await noneLeft(marker)
}, 90_000)
