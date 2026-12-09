import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve, sep } from "node:path"
import { serveRegistry } from "./packed-apps.ts"

const REPO = resolve(import.meta.dir, "..")
const STEP_MS = 240_000
const QWIK = "2.0.0-rc.6"

async function run(cmd: string[], cwd: string, env: Record<string, string | undefined>): Promise<void> {
  console.log(`$ ${cmd.join(" ")}`)
  const child = Bun.spawn(cmd, { cwd, env, stdin: "ignore", stdout: "inherit", stderr: "inherit", timeout: STEP_MS })
  const code = await child.exited
  if (code !== 0) throw new Error(`${cmd.join(" ")} exited with ${child.signalCode ?? code}`)
}

function check(ok: boolean, message: string): void {
  if (!ok) throw new Error(message)
  console.log(`ok: ${message}`)
}

/** A Qwik app that installs `@hamur/content` and `@hamur/adapter-qwik` from tarballs and builds a catch-all page with `@hamur/content/qwik`. */
async function main(tarballs: string): Promise<void> {
  const { server, manifests } = serveRegistry(resolve(tarballs))
  const versionOf = (name: string): string => {
    const found = manifests.find((manifest) => manifest.name === name)?.version
    if (typeof found === "string") return found
    // A package that did not change since its release is not packed; the registry serves it from npm.
    const dir = join(REPO, "packages", name === "hamur" ? "hamur" : name.replace("@hamur/", ""))
    const released = (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version?: unknown }).version
    if (typeof released !== "string")
      throw new Error(`${tarballs} has no tarball of ${name}, and ${dir} has no version`)
    return released
  }
  const parent = realpathSync(mkdtempSync(join(tmpdir(), "hamur-packed-content-qwik-")))
  const dir = join(parent, "app")
  const temp = join(parent, "tmp")
  mkdirSync(temp)
  const env = {
    ...process.env,
    BUN_CONFIG_REGISTRY: server.url.href,
    BUN_INSTALL_CACHE_DIR: join(parent, "cache"),
    NO_COLOR: "1",
    TMPDIR: temp,
  }
  try {
    cpSync(join(REPO, "tests/fixtures/content-pages-qwik"), dir, { recursive: true })
    const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Record<string, unknown>
    manifest.dependencies = {
      hamur: versionOf("hamur"),
      "@hamur/adapter-qwik": versionOf("@hamur/adapter-qwik"),
      "@hamur/content": versionOf("@hamur/content"),
      "@qwik.dev/core": QWIK,
    }
    writeFileSync(join(dir, "package.json"), JSON.stringify(manifest, null, 2))
    await run(["bun", "install"], dir, env)
    const content = realpathSync(join(dir, "node_modules/@hamur/content"))
    check(content.startsWith(parent + sep), `@hamur/content is installed in the app's folder (${content})`)
    check(
      existsSync(join(content, "dist/adapters/qwik.qwik.mjs")),
      "@hamur/content ships its Qwik components as dist/adapters/qwik.qwik.mjs",
    )
    const hamur = join(dir, "node_modules/.bin/hamur")
    await run([hamur, "build"], dir, env)
    const client = join(dir, ".output/public")
    const scripts = (readdirSync(client, { recursive: true }) as string[]).filter((file) => file.endsWith(".js"))
    check(
      scripts.some((file) => readFileSync(join(client, file), "utf8").includes("Page not found")),
      "the client build holds the segments of useContentPage",
    )
    console.log(`$ ${hamur} preview --port 0`)
    const child = Bun.spawn([hamur, "preview", "--port", "0"], {
      cwd: dir,
      env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    try {
      const origin = await new Promise<string>((resolveOrigin, reject) => {
        let output = ""
        const timer = setTimeout(
          () => reject(new Error(`preview did not serve in ${STEP_MS / 1000} s:\n${output}`)),
          STEP_MS,
        )
        const read = async (stream: ReadableStream<Uint8Array>) => {
          for await (const chunk of stream) {
            output += new TextDecoder().decode(chunk)
            const url = /Local: (https?:\/\/[^\s/]+)/.exec(output)?.[1]
            if (url) {
              clearTimeout(timer)
              resolveOrigin(url)
            }
          }
        }
        void read(child.stdout)
        void read(child.stderr)
        void child.exited.then((code) => reject(new Error(`preview exited with ${code} before it served:\n${output}`)))
      })
      const response = await fetch(`${origin}/docs/intro`, { headers: { accept: "text/html" } })
      const html = await response.text()
      check(response.status === 200, `/docs/intro answered ${response.status}`)
      check(html.includes("Welcome to the docs."), "the entry's body is rendered")
      check(/class="alert"/.test(html) && html.includes("Heads up"), "its MDC component is rendered with its slot")
      check(html.includes('href="#setup"'), "its toc is rendered")
    } finally {
      child.kill("SIGTERM")
      await Promise.race([child.exited, Bun.sleep(10_000)])
      child.kill("SIGKILL")
    }
  } finally {
    await server.stop(true)
    rmSync(parent, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const [tarballs] = process.argv.slice(2)
  if (!tarballs) {
    console.error("usage: bun scripts/packed-content-qwik.ts <folder of .tgz files>")
    process.exit(2)
  }
  await main(tarballs).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  })
  console.log("The Qwik content app works.")
  process.exit(0)
}
