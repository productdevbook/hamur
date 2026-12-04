import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve, sep } from "node:path"
import { isFrameworkPackage } from "../packages/hamur/src/shared/packages.ts"

const NPM = "https://registry.npmjs.org"
const LIBRARIES = ["angular", "react", "vue", "svelte", "solid", "preact", "html"]
const AT_ONCE = 3
const STEP_MS = 180_000
const CHANGE_MS = 60_000
/** A package's `dist/` is for Node alone: in a bundle it is a second copy of a module that the bundle has from `src/`. */
const SECOND_COPY = /node_modules\/(?:@hamur\/[\w-]+|hamur)\/dist\/[^"'\s]*/

type Json = Record<string, any>
type Env = Record<string, string | undefined>

/** An npm registry on a free port: this repository's packages come from `tarballs` alone, every other one from npm. */
export function serveRegistry(tarballs: string): { server: Bun.Server<undefined>; version: string } {
  const packages = new Map<string, { manifest: Json; file: string; integrity: string }>()
  for (const file of readdirSync(tarballs).filter((name) => name.endsWith(".tgz"))) {
    const read = Bun.spawnSync(["tar", "-xOzf", join(tarballs, file), "package/package.json"])
    if (read.exitCode !== 0) throw new Error(`${file}: ${read.stderr.toString()}`)
    const manifest = JSON.parse(read.stdout.toString()) as Json
    const bytes = readFileSync(join(tarballs, file))
    const integrity = `sha512-${new Bun.CryptoHasher("sha512").update(bytes).digest("base64")}`
    packages.set(manifest.name, { manifest, file, integrity })
  }
  const version = packages.get("hamur")?.manifest.version as string | undefined
  if (version === undefined) throw new Error(`${tarballs} has no tarball of hamur`)
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    idleTimeout: 120,
    async fetch(request) {
      const { origin, pathname } = new URL(request.url)
      if (pathname.startsWith("/-/")) return new Response(Bun.file(join(tarballs, basename(pathname))))
      const name = decodeURIComponent(pathname.slice(1))
      const packed = packages.get(name)
      if (packed) {
        const { manifest, file, integrity } = packed
        const dist = { integrity, tarball: `${origin}/-/${file}` }
        return Response.json({
          name,
          "dist-tags": { latest: manifest.version },
          versions: { [manifest.version]: { ...manifest, dist } },
        })
      }
      if (isFrameworkPackage(name)) return new Response(`${name} is not packed`, { status: 404 })
      const answer = await fetch(NPM + pathname, { headers: { accept: request.headers.get("accept") ?? "*/*" } })
      const type = answer.headers.get("content-type") ?? "application/json"
      return new Response(answer.body, { status: answer.status, headers: { "content-type": type } })
    },
  })
  return { server, version }
}

/** A handler that needs the request context, which a second copy of the server's runtime does not have. */
const PATH_HANDLER = `import { defineHandler, getRequestURL, useEvent } from "hamur/server"

export const path = defineHandler({
  route: "/api/path",
  method: "GET",
  handler: () => ({ path: getRequestURL(useEvent()).pathname }),
})
`

class App {
  readonly log: string[] = []
  readonly dir: string

  constructor(
    readonly library: string,
    readonly parent: string,
    readonly env: Env,
  ) {
    this.dir = join(parent, `${library}-app`)
  }

  private check(ok: boolean, message: string): void {
    if (!ok) throw new Error(message)
    this.log.push(`ok: ${message}`)
  }

  private async read(stream: ReadableStream<Uint8Array>, add: (text: string) => void): Promise<void> {
    const decoder = new TextDecoder()
    for await (const chunk of stream) {
      const text = decoder.decode(chunk, { stream: true })
      this.log.push(text.trimEnd())
      add(text)
    }
  }

  private async run(cmd: string[], cwd = this.dir): Promise<void> {
    const started = performance.now()
    this.log.push(`$ ${cmd.join(" ")}`)
    const child = Bun.spawn(cmd, {
      cwd,
      env: this.env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      timeout: STEP_MS,
      killSignal: "SIGKILL",
    })
    const add = () => {}
    const [code] = await Promise.all([child.exited, this.read(child.stdout, add), this.read(child.stderr, add)])
    const took = `${((performance.now() - started) / 1000).toFixed(1)} s`
    this.check(code === 0, `${cmd.join(" ")} exited with ${child.signalCode ?? code} after ${took}`)
  }

  /** Runs `check` against the server of `cmd`, which is stopped whatever the outcome. */
  private async serve(cmd: string[], check: (origin: string) => Promise<void>): Promise<void> {
    this.log.push(`$ ${cmd.join(" ")}`)
    const child = Bun.spawn(cmd, { cwd: this.dir, env: this.env, stdin: "ignore", stdout: "pipe", stderr: "pipe" })
    const origin = Promise.withResolvers<string>()
    let output = ""
    const add = (text: string) => {
      output += text
      const url = /Local: (https?:\/\/[^\s/]+)/.exec(output)?.[1]
      if (url) origin.resolve(url)
    }
    const reading = Promise.all([this.read(child.stdout, add), this.read(child.stderr, add)])
    void child.exited.then((code) => origin.reject(new Error(`${cmd.join(" ")} exited with ${code} before it served`)))
    const late = setTimeout(
      () => origin.reject(new Error(`${cmd.join(" ")} did not serve in ${STEP_MS / 1000} s`)),
      STEP_MS,
    )
    try {
      await check(await origin.promise)
    } finally {
      clearTimeout(late)
      child.kill("SIGTERM")
      const killed = setTimeout(() => child.kill("SIGKILL"), 10_000)
      await child.exited
      clearTimeout(killed)
      // A process the server left behind may hold the pipes open.
      await Promise.race([reading, Bun.sleep(5_000)])
    }
  }

  private async get(url: string, accept = "*/*"): Promise<string> {
    const response = await fetch(url, { headers: { accept }, signal: AbortSignal.timeout(CHANGE_MS) })
    const text = await response.text()
    if (response.status !== 200) throw new Error(`${url} answered ${response.status}:\n${text.slice(0, 4000)}`)
    return text
  }

  /** The home page with the scripts it loads, a server handler and one that reads the request context. */
  private async answers(origin: string): Promise<void> {
    const home = await this.get(`${origin}/`, "text/html")
    this.check(home.includes(`<h1>${this.library}-app</h1>`), "the home page is rendered on the server")
    const scripts = [...home.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([, src]) => new URL(src!, origin).href)
    for (const script of scripts) {
      const second = SECOND_COPY.exec(await this.get(script))
      this.check(
        !second,
        `${script} answers and holds one copy of each package${second ? ` (found ${second[0]})` : ""}`,
      )
    }
    const hello = await this.get(`${origin}/api/hello`)
    this.check(hello.includes(`Hello from ${this.library}-app`), `/api/hello answered ${hello}`)
    const path = await this.get(`${origin}/api/path`)
    this.check(path.includes('"/api/path"'), `/api/path read the request context and answered ${path}`)
  }

  private async shows(url: string, text: string): Promise<void> {
    const end = Date.now() + CHANGE_MS
    let last = ""
    while (Date.now() < end) {
      last = await this.get(url, "text/html").catch(String)
      if (last.includes(text)) return this.check(true, `${url} shows ${text}`)
      await Bun.sleep(250)
    }
    throw new Error(`${url} did not show ${text} in ${CHANGE_MS / 1000} s; it answered:\n${last.slice(0, 4000)}`)
  }

  private async built(hamur: string, ...preset: string[]): Promise<void> {
    await this.run([hamur, "build", ...preset])
    const output = join(this.dir, ".output/server")
    const maps = (readdirSync(output, { recursive: true }) as string[]).filter((file) => file.endsWith(".map"))
    this.check(maps.length > 0, "the server build wrote source maps")
    const second = maps.flatMap((file) => {
      const { sources } = JSON.parse(readFileSync(join(output, file), "utf8")) as { sources: string[] }
      return sources.filter((source) => SECOND_COPY.test(source))
    })
    this.check(!second.length, `the server bundle holds one copy of each package (${second.length} from dist/)`)
    await this.serve([hamur, "preview", "--port", "0"], (origin) => this.answers(origin))
  }

  async try(version: string): Promise<void> {
    await this.run(["bunx", `hamur@${version}`, "init", this.dir, "--framework", this.library], this.parent)
    const door = join(this.dir, "server/index.ts")
    writeFileSync(join(this.dir, "server/path.ts"), PATH_HANDLER)
    writeFileSync(door, `${readFileSync(door, "utf8")}export { path } from "./path.ts"\n`)
    await this.run(["bun", "install"])
    for (const name of ["hamur", `@hamur/adapter-${this.library}`, "@hamur/devtools"]) {
      const dir = realpathSync(join(this.dir, "node_modules", name))
      const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Json
      this.check(dir.startsWith(this.parent + sep), `${name} is installed in the app's folder (${dir})`)
      this.check(manifest.version === version, `${name} is ${manifest.version}`)
    }
    const hamur = join(this.dir, "node_modules/.bin/hamur")
    await this.serve([hamur, "dev", "--port", "0"], async (origin) => {
      await this.answers(origin)
      const panel = await this.get(`${origin}/_hamur/devtools/panel.js`)
      this.check(panel.length > 0, "the devtools panel is built")
      const page = readdirSync(join(this.dir, "app/pages")).find((name) => name.startsWith("about."))!
      await this.shows(`${origin}/about`, "About</h1>")
      const file = join(this.dir, "app/pages", page)
      writeFileSync(file, readFileSync(file, "utf8").replace("<h1>About</h1>", "<h1>Edited</h1>"))
      await this.shows(`${origin}/about`, "Edited</h1>")
    })
    await this.built(hamur)
    await this.built(hamur, "--preset", "node")
    await this.run(["bun", "run", "typecheck"])
    await this.run(["bun", "run", "test"])
    await this.run([hamur, "generate"])
  }
}

if (import.meta.main) {
  const [tarballs, ...chosen] = process.argv.slice(2)
  const unknown = chosen.filter((library) => !LIBRARIES.includes(library))
  if (!tarballs || unknown.length) {
    console.error(`usage: bun scripts/packed-apps.ts <folder of .tgz files> [${LIBRARIES.join("|")}...]`)
    process.exit(2)
  }
  const { server, version } = serveRegistry(resolve(tarballs))
  const parent = realpathSync(mkdtempSync(join(tmpdir(), "hamur-packed-")))
  const failed: string[] = []
  const queue = chosen.length ? chosen : [...LIBRARIES]
  const worker = async () => {
    for (let library = queue.shift(); library; library = queue.shift()) {
      const home = join(parent, library)
      const temp = join(home, "tmp")
      mkdirSync(temp, { recursive: true })
      // Bun's install cache and bunx's folder are keyed by name and version, and npm may have the version of these tarballs already.
      const app = new App(library, home, {
        ...process.env,
        BUN_CONFIG_REGISTRY: server.url.href,
        BUN_INSTALL_CACHE_DIR: join(home, "cache"),
        NO_COLOR: "1",
        TMPDIR: temp,
      })
      const started = performance.now()
      let error: unknown
      await app.try(version).catch((thrown: unknown) => {
        error = thrown
        failed.push(library)
      })
      const took = `${((performance.now() - started) / 1000).toFixed(0)} s`
      console.log(`::group::${library}: ${error ? "failed" : "works"} (${took})\n${app.log.join("\n")}\n::endgroup::`)
      if (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.log(`::error::${library}: ${message.split("\n")[0]}\n${message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  await server.stop(true)
  rmSync(parent, { recursive: true, force: true })
  console.log(failed.length ? `Failed with the packed packages: ${failed.join(", ")}` : "Every app works.")
  process.exit(failed.length ? 1 : 0)
}
