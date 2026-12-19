import { existsSync } from "node:fs"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { freePort, linkPackages } from "./app.ts"
import { track } from "./processes.ts"
import { cliEnv } from "./cli-env.ts"

const REPO = join(import.meta.dir, "../..")
const FIXTURES = join(REPO, "tests/fixtures")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")

/** The Vite plugins are devDependencies of their fixture only, so a temp copy gets symlinks to what `bun install` put in the repo. */
export async function linkFixtureDeps(root: string, name: string): Promise<void> {
  const file = join(FIXTURES, name, "package.json")
  const manifest = (existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : {}) as {
    devDependencies?: Record<string, string>
  }
  for (const dep of Object.keys(manifest.devDependencies ?? {})) {
    const source = [join(FIXTURES, name, "node_modules", dep), join(REPO, "node_modules", dep)].find(existsSync)
    if (!source) throw new Error(`${dep} of ${name} is not installed; run bun install`)
    const target = join(root, "node_modules", dep)
    await mkdir(dirname(target), { recursive: true })
    await symlink(source, target).catch(() => {})
  }
}

export async function outputText(dir: string): Promise<string> {
  const files = (await readdir(dir, { recursive: true })).filter((file) => /\.(m?js|css)$/.test(file))
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
}

export interface DevFixture {
  base: string
  /** The temp copy the dev server runs in. */
  root: string
  output(): string
  until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms?: number): Promise<T>
  stop(): Promise<void>
}

/** Copies `tests/fixtures/<name>` to a temp dir and runs `hamur dev` there; resolves once the server prints its address, or once `ready` finds its line in the output. */
export async function devFixture(
  name: string,
  ready = "Local:",
  prepare?: (root: string) => void | Promise<void>,
): Promise<DevFixture> {
  const root = await mkdtemp(join(tmpdir(), `hamur-${name}-dev-`))
  await cp(join(FIXTURES, name), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$/.test(source),
  })
  await linkPackages(root)
  await linkFixtureDeps(root, name)
  await prepare?.(root)
  const port = freePort()
  const proc = track(
    Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
      env: cliEnv(),
      cwd: root,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  const until: DevFixture["until"] = async (read, done, what, ms = 20_000) => {
    const end = Date.now() + ms
    let last: Awaited<ReturnType<typeof read>> | undefined
    while (Date.now() < end) {
      try {
        last = await read()
        if (done(last)) return last
      } catch {}
      await Bun.sleep(100)
    }
    throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
  }
  const stop = async () => {
    proc.kill("SIGTERM")
    await proc.exited
    await rm(root, { recursive: true, force: true })
  }
  try {
    await until(
      async () => output,
      (text) => text.includes(ready),
      "the dev server",
      60_000,
    )
  } catch (error) {
    await stop()
    throw error
  }
  return { base: `http://localhost:${port}`, root, output: () => output, until, stop }
}
