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
import { basename, dirname, join, resolve, sep } from "node:path"

const NPM = "https://registry.npmjs.org"
const REPO = resolve(import.meta.dir, "..")
const LIBRARIES = ["angular", "react", "vue", "svelte", "solid", "preact", "html"]
const ENTRY_LIBRARIES = [...LIBRARIES, "qwik"]
const AT_ONCE = 4
const STEP_MS = 180_000
const CHANGE_MS = 60_000
/** A package's `dist/` is for Node alone: in a bundle it is a second copy of a module that the bundle has from `src/`. */
const SECOND_COPY = /node_modules\/(?:@hamur\/[\w-]+|hamur)\/dist\/[^"'\s]*/

/** Packages with a `.` entry that is no module for `use`. */
const NOT_MODULES = new Set(["@hamur/fumadocs", "@hamur/vite-compat"])
const SITE = `
  site: { url: "https://packed.example" },
  `
const MODULE_CALLS: Record<string, string> = {
  "@hamur/mail": '{ from: "packed@packed.example" }',
  "@hamur/polar": '{ products: { handbook: { benefits: ["handbook"] } } }',
  "@hamur/i18n": '{ locales: ["en", "fr"], defaultLocale: "en" }',
}
const MODULE_FILES = {
  "locales/en.json": `{ "hello": "Hello" }\n`,
  "locales/fr.json": `{ "hello": "Bonjour" }\n`,
  "content.config.ts": `import { defineCollection, defineContentConfig } from "@hamur/content"

export default defineContentConfig({
  collections: { notes: defineCollection({ type: "page", source: "notes/*.md" }) },
})
`,
}
/** An error line of `tsc` in one of this repository's packages, or in no file at all. */
const PACKAGE_ERROR = /^(?:(?:\.\.\/)*node_modules\/(?:@hamur\/[\w-]+|hamur)\/.*)?error TS\d+/

type Json = Record<string, any>
type Env = Record<string, string | undefined>

/** The first-party modules a package cannot work without: its `@hamur/*` peers that are no adapter and not optional. */
const needsOf = ({ peerDependencies = {}, peerDependenciesMeta = {} }: Json): string[] =>
  Object.keys(peerDependencies).filter(
    (peer) =>
      peer.startsWith("@hamur/") && !peer.startsWith("@hamur/adapter-") && !peerDependenciesMeta[peer]?.optional,
  )

/** An npm registry on a free port: the packages of `tarballs` come from there, every other one from npm. */
export function serveRegistry(tarballs: string): {
  server: Bun.Server<undefined>
  version: string
  manifests: Json[]
} {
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
      const starters = packages.get("@hamur/starters")
      if (starters && pathname === `/@hamur/starters/-/starters-${version}.tgz`)
        return new Response(Bun.file(join(tarballs, starters.file)))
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
      const answer = await fetch(NPM + pathname, { headers: { accept: request.headers.get("accept") ?? "*/*" } })
      const type = answer.headers.get("content-type") ?? "application/json"
      return new Response(answer.body, { status: answer.status, headers: { "content-type": type } })
    },
  })
  return { server, version, manifests: [...packages.values()].map(({ manifest }) => manifest) }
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

  /** The bun preset writes server maps, which show whether a package was bundled twice; the node preset writes none. */
  private async built(hamur: string, ...preset: string[]): Promise<void> {
    await this.run([hamur, "build", ...preset])
    const output = join(this.dir, ".output/server")
    const maps = (readdirSync(output, { recursive: true }) as string[]).filter((file) => file.endsWith(".map"))
    const node = preset.includes("node")
    this.check(
      node ? !maps.length : maps.length > 0,
      `the ${node ? "node" : "bun"} server build ${node ? "wrote no" : "wrote"} source maps`,
    )
    const second = maps.flatMap((file) => {
      const { sources } = JSON.parse(readFileSync(join(output, file), "utf8")) as { sources: string[] }
      return sources.filter((source) => SECOND_COPY.test(source))
    })
    this.check(!second.length, `the server bundle holds one copy of each package (${second.length} from dist/)`)
    await this.serve([hamur, "preview", "--port", "0"], (origin) => this.answers(origin))
  }

  /** The packages an app of this library can install; `@hamur/alpine` names no adapter and works with html alone, and a package that needs one this library cannot install is left out with it. */
  private packages(manifests: Json[]): Json[] {
    const fits = manifests.filter(({ name, exports, peerDependencies = {} }) => {
      if (name === "hamur" || name.startsWith("@hamur/adapter-") || Object.keys(exports).length === 1) return false
      if (name === "@hamur/alpine") return this.library === "html"
      const adapters = Object.keys(peerDependencies).filter((peer) => peer.startsWith("@hamur/adapter-"))
      return !adapters.length || adapters.includes(`@hamur/adapter-${this.library}`)
    })
    const kept = new Set(fits.map(({ name }) => name as string))
    for (let shrank = true; shrank;) {
      shrank = false
      for (const manifest of fits) {
        if (kept.has(manifest.name) && needsOf(manifest).some((peer) => !kept.has(peer))) {
          kept.delete(manifest.name)
          shrank = true
        }
      }
    }
    return fits.filter(({ name }) => kept.has(name))
  }

  /** Every package in one app, each entry imported, with the declarations checked too: `skipLibCheck` hides an error in them. A package that another one names an optional peer is added in a second round, so the first is the app of a user who installs the one without the other; a package that needs one of the second round waits for it. */
  private async checkPackages(manifests: Json[]): Promise<void> {
    const packages = this.packages(manifests)
    const optional = new Set(
      manifests.flatMap(({ peerDependenciesMeta = {} }) =>
        Object.entries(peerDependenciesMeta as Json)
          .filter(([name, peer]) => peer.optional && name.startsWith("@hamur/") && !name.startsWith("@hamur/adapter-"))
          .map(([name]) => name),
      ),
    )
    const later = new Set(optional)
    for (let grew = true; grew;) {
      grew = false
      for (const manifest of packages) {
        if (later.has(manifest.name)) continue
        if (needsOf(manifest).some((peer) => later.has(peer))) {
          later.add(manifest.name)
          grew = true
        }
      }
    }
    const alone = packages.filter(({ name }) => !later.has(name))
    const config = readFileSync(join(this.dir, "hamur.config.ts"), "utf8")
    await this.typecheck(alone, config)
    if (alone.length < packages.length) await this.typecheck(packages, config)
  }

  private async typecheck(packages: Json[], config: string): Promise<void> {
    const manifestFile = join(this.dir, "package.json")
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as Json
    for (const { name, version } of packages) manifest.dependencies[name] = version
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 2))

    const modules = packages
      .filter(({ name, exports }) => exports["."] && name !== "@hamur/devtools" && !NOT_MODULES.has(name))
      .map(({ name }, at) => ({ name, id: `module${at}` }))
    const configFile = join(this.dir, "hamur.config.ts")
    const listed = "use: [devtools()]"
    this.check(config.includes(listed), `hamur.config.ts has ${listed}`)
    writeFileSync(
      configFile,
      modules.map(({ name, id }) => `import ${id} from "${name}"\n`).join("") +
        config.replace(
          listed,
          `${SITE}use: [devtools(), ${modules.map(({ id, name }) => `${id}(${MODULE_CALLS[name] ?? ""})`).join(", ")}]`,
        ),
    )
    for (const [file, text] of Object.entries(MODULE_FILES)) {
      mkdirSync(dirname(join(this.dir, file)), { recursive: true })
      writeFileSync(join(this.dir, file), text)
    }
    const entries = packages.flatMap(({ name, exports }) =>
      Object.entries(exports as Json)
        .filter(
          ([key, value]) => value.types && (key === `./${this.library}` || !ENTRY_LIBRARIES.includes(key.slice(2))),
        )
        .map(([key]) => name + key.slice(1)),
    )
    writeFileSync(
      join(this.dir, "app/packages.ts"),
      entries.map((entry) => `import type {} from "${entry}"\n`).join(""),
    )
    await this.run(["bun", "install"])
    const tsc = [join(REPO, "node_modules/.bin/tsc"), "--noEmit", "-p", ".hamur/tsconfig.json"]
    const child = Bun.spawn([...tsc, "--skipLibCheck", "false", "--pretty", "false"], {
      cwd: this.dir,
      env: this.env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "inherit",
      timeout: STEP_MS,
      killSignal: "SIGKILL",
    })
    const [output] = await Promise.all([new Response(child.stdout).text(), child.exited])
    const errors = output.split("\n").filter((line) => PACKAGE_ERROR.test(line))
    if (errors.length) throw new Error(`the types of the packages have errors\n${errors.join("\n")}`)
    this.check(child.exitCode !== null && child.exitCode < 3, `tsc checked the types of ${packages.length} packages`)
  }

  async try(version: string, manifests: Json[]): Promise<void> {
    if (this.library === "html" && manifests.some(({ name }) => name === "@hamur/starters")) {
      const site = join(this.parent, "cms-site")
      await this.run(
        ["bunx", `hamur@${version}`, "init", site, "--framework", "html", "--template", "cms", "--install"],
        this.parent,
      )
      await this.run(["bun", "run", "typecheck"], site)
    }
    await this.run(["bunx", `hamur@${version}`, "init", this.dir, "--framework", this.library], this.parent)
    const door = join(this.dir, "server/index.ts")
    writeFileSync(join(this.dir, "server/path.ts"), PATH_HANDLER)
    writeFileSync(door, `${readFileSync(door, "utf8")}export { path } from "./path.ts"\n`)
    await this.run(["bun", "install"])
    const packed = new Map(manifests.map(({ name, version }) => [name as string, version as string]))
    for (const name of ["hamur", `@hamur/adapter-${this.library}`, "@hamur/devtools"]) {
      const dir = realpathSync(join(this.dir, "node_modules", name))
      const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Json
      this.check(dir.startsWith(this.parent + sep), `${name} is installed in the app's folder (${dir})`)
      const wanted = packed.get(name)
      this.check(wanted === undefined || manifest.version === wanted, `${name} is ${manifest.version}`)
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
    await this.run(["bun", "run", "test"])
    await this.run([hamur, "generate"])
    // Its `Await` gives the page a value whose type comes from the adapter's component.
    const pages = join(REPO, "examples/render-modes", this.library, "app/pages")
    for (const file of existsSync(pages) ? readdirSync(pages).filter((name) => name.startsWith("streamed.")) : [])
      cpSync(join(pages, file), join(this.dir, "app/pages", file))
    await this.run(["bun", "run", "typecheck"])
    await this.checkPackages(manifests)
  }
}

if (import.meta.main) {
  const [tarballs, ...chosen] = process.argv.slice(2)
  const unknown = chosen.filter((library) => !LIBRARIES.includes(library))
  if (!tarballs || unknown.length) {
    console.error(`usage: bun scripts/packed-apps.ts <folder of .tgz files> [${LIBRARIES.join("|")}...]`)
    process.exit(2)
  }
  const { server, version, manifests } = serveRegistry(resolve(tarballs))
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
        npm_config_registry: server.url.href,
        BUN_INSTALL_CACHE_DIR: join(home, "cache"),
        NO_COLOR: "1",
        TMPDIR: temp,
      })
      const started = performance.now()
      let error: unknown
      await app.try(version, manifests).catch((thrown: unknown) => {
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
