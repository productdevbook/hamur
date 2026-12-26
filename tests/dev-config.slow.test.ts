import { afterEach, expect, test } from "bun:test"
import { chmod, cp, link, mkdtemp, readFile, stat, utimes, writeFile } from "node:fs/promises"
import { X509Certificate } from "node:crypto"
import { networkInterfaces, tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { existsSync, readFileSync } from "node:fs"
import { inUse } from "../packages/hamur/src/dev/listen.ts"
import { devCertificateNames, ensureDevCertificate } from "../packages/hamur/src/dev/cert.ts"
import { qrLines } from "../packages/hamur/src/cli/qr.ts"
import { devCookieValue } from "../packages/hamur/src/dev/dev-data.ts"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, writeDoorFiles } from "./utils/app.ts"
import { freePort, startOnFreePort } from "./utils/ports.ts"
import { LOCATOR_ICON, TAB_ICONS } from "../packages/devtools/src/icons.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"
import { removeDirectory } from "./utils/remove.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []
const servers: Bun.Server<undefined>[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  for (const server of servers.splice(0)) await server.stop(true)
  await Promise.all(roots.splice(0).map((root) => removeDirectory(root)))
})

function hold(port: number, hostname?: string): Bun.Server<undefined> | undefined {
  try {
    const server = Bun.serve({ port, hostname, fetch: () => new Response("held") })
    servers.push(server)
    return server
  } catch {
    return undefined
  }
}

const ipv4 = () =>
  Object.values(networkInterfaces())
    .flat()
    .filter((address) => address?.family === "IPv4" && !address.internal)
    .map((address) => address!.address)

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 20_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output()}`)
}

async function app(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-config-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeDoorFiles(root, files)
  await linkPackages(root)
  return root
}

interface StartOptions {
  /** `false`: no `--port`. */
  port?: number | false
  args?: string[]
  cwd?: string
  env?: Record<string, string | undefined>
}

function spawnDev(root: string, options: StartOptions = {}) {
  const port = options.port === false ? undefined : (options.port ?? freePort())
  const args = [
    process.execPath,
    CLI,
    "dev",
    root,
    ...(port === undefined ? [] : ["--port", String(port)]),
    ...(options.args ?? []),
  ]
  const proc = Bun.spawn(args, {
    cwd: options.cwd ?? root,
    env: options.env ?? process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let text = ""
  let stderr = ""
  const decoder = new TextDecoder()
  const drained = [proc.stdout, proc.stderr].map(async (stream) => {
    for await (const chunk of stream) {
      const part = decoder.decode(chunk)
      text += part
      if (stream === proc.stderr) stderr += part
    }
  })
  return { proc, output: () => text, stderr: () => stderr, drained: Promise.all(drained) }
}

async function localOf(dev: ReturnType<typeof spawnDev>): Promise<string> {
  for (const end = Date.now() + 30_000; Date.now() < end; await Bun.sleep(100)) {
    const base = dev.output().match(/Local: (\S+)\/\n/)?.[1]
    if (base) return base
    if (dev.proc.exitCode !== null) {
      await dev.drained
      throw new Error(`hamur dev exited with ${dev.proc.exitCode} before it listened:\n${dev.output()}`)
    }
  }
  throw new Error(`Timed out waiting for the dev server\n${dev.output()}`)
}

async function start(files: Record<string, string>, options: StartOptions = {}) {
  const root = await app(files)
  const run = async (port: number | false) => {
    const dev = spawnDev(root, { ...options, port })
    return { root, base: await localOf(dev), ...dev }
  }
  return options.port === undefined ? startOnFreePort(run) : run(options.port)
}

const hello = (base: string) => fetch(`${base}/api/hello`).then((response) => response.status)

test("a save made right after Local: is applied", async () => {
  const { root, base, output } = await start({}, { port: false, args: ["--debug", "--port", "0"] })
  await writeFile(
    join(root, "server/api/hello.ts"),
    `import { defineHandler } from "hamur/server";\n\nexport const apiHello = defineHandler({ route: "/api/hello", method: "*", raw: true, handler: () => ({ hello: "route-2" }) });\n`,
  )
  await until(
    () => fetch(`${base}/api/hello`).then((response) => response.json()),
    (body) => (body as { hello: string }).hello === "route-2",
    "the saved route",
    output,
  )
  expect(output()).not.toContain("reported no probe")
}, 60_000)

test("starting hamur dev removes probe files a previous run left in the watched directories", async () => {
  const stale = [".hamur-probe", "app/.hamur-probe", "server/.hamur-probe"]
  const root = await app(Object.fromEntries(stale.map((file) => [file, ""])))
  const old = new Date(Date.now() - 120_000)
  for (const file of stale) await utimes(join(root, file), old, old)
  await localOf(spawnDev(root, { port: 0 }))
  expect(stale.filter((file) => existsSync(join(root, file)))).toEqual([])
}, 60_000)

test("a change to a local module file restarts hamur dev", async () => {
  const module = (value: string) =>
    `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup(options, hamur) { hamur.options.runtimeConfig.public.v = ${JSON.stringify(value)}; } });\n`
  const { root, base, output } = await start({
    "hamur.config.ts": `import m from "./modules/m.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [m()] }));\n`,
    "modules/m.ts": module("one"),
    "/api/v": `import { useRuntimeConfig } from "hamur/server";\nexport default (event) => useRuntimeConfig(event).public;\n`,
  })
  const read = async () => (await (await fetch(`${base}/api/v`)).json()) as { v: string }
  expect(await read()).toEqual({ v: "one" })
  await writeFile(join(root, "modules/m.ts"), module("two"))
  await until(read, (body) => body.v === "two", "the restarted server", output)
  expect(output()).toContain("modules/m.ts changed, restarting")
}, 60_000)

test("a package installed while hamur dev runs resolves after one restart on the same port", async () => {
  const { root, base, output } = await start({
    "app/pages/pad.ts": `import pad from "left-pad-hamur";\n\nexport default (): string => \`<p>\${pad("x")}</p>\`;\n`,
    "/api/pad": `import pad from "left-pad-hamur";\n\nexport default () => ({ pad: pad("y") });\n`,
  })
  const answer = (path: string) =>
    fetch(`${base}${path}`, { headers: { accept: "text/html" } }).then(async (response) => ({
      status: response.status,
      text: await response.text(),
    }))
  expect((await answer("/pad")).status).toBe(500)
  expect((await answer("/api/pad")).status).toBe(500)
  await Bun.$`mkdir -p ${join(root, "node_modules/left-pad-hamur")}`
  await writeFile(
    join(root, "node_modules/left-pad-hamur/package.json"),
    JSON.stringify({ name: "left-pad-hamur", version: "1.0.0", type: "module", exports: "./index.js" }),
  )
  await writeFile(join(root, "node_modules/left-pad-hamur/index.js"), `export default (value) => "padded-" + value;\n`)
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "app", type: "module", dependencies: { "left-pad-hamur": "1.0.0" } }),
  )
  await until(
    () => answer("/api/pad"),
    (result) => result.status === 200 && result.text.includes("padded-y"),
    "the route after the install",
    output,
    5_000,
  )
  await until(
    () => answer("/pad"),
    (result) => result.status === 200 && result.text.includes("padded-x"),
    "the page after the install",
    output,
    5_000,
  )
  expect(output().split("[hamur] package.json changed, restarting").length - 1).toBe(1)
}, 60_000)

test("a restart exits for the parent to restart it while the page request is still unanswered", async () => {
  const { root, base, output, proc } = await start({
    "app/pages/missing.ts": `import pad from "not-installed-hamur";\n\nexport default (): string => \`<p>\${pad("x")}</p>\`;\n`,
  })
  let polling = true
  const poll = (async () => {
    while (polling)
      await fetch(`${base}/missing`, { headers: { accept: "text/html" } }).then(
        (response) => response.text(),
        () => undefined,
      )
  })()
  await Bun.sleep(500)
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", type: "module" }))
  const locals = () => output().split("[hamur] Local:").length - 1
  await until(
    async () => (proc.exitCode === null ? locals() : -1),
    (count) => count !== 1,
    "the restart",
    output,
    15_000,
  )
  polling = false
  await poll
  expect(proc.exitCode).toBeNull()
  expect(locals()).toBe(2)
  expect((await fetch(`${base}/missing`, { headers: { accept: "text/html" } })).status).toBe(500)
}, 60_000)

test("devServer.https serves the dev server over TLS", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-cert-"))
  roots.push(dir)
  const made = Bun.spawnSync(
    [
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      join(dir, "key.pem"),
      "-out",
      join(dir, "cert.pem"),
      "-subj",
      "/CN=localhost",
      "-days",
      "1",
    ],
    { stderr: "pipe" },
  )
  expect(made.exitCode).toBe(0)
  const { base, output, root } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { https: { key: ${JSON.stringify(join(dir, "key.pem"))}, cert: ${JSON.stringify(join(dir, "cert.pem"))} } } }));\n`,
  })
  expect(output()).toContain("Local: https://")
  const tls = { tls: { rejectUnauthorized: false } }
  expect(await (await fetch(`${base}/api/hello`, tls)).json()).toEqual({ hello: "route-1" })
  const page = await fetch(base, { ...tls, headers: { accept: "text/html" } })
  expect(page.status).toBe(200)
  expect(await page.text()).toContain("data-bun-dev-server-script")
  expect(existsSync(join(root, ".hamur/dev/cert"))).toBe(false)
}, 60_000)

const HTTPS_NOTICE =
  "[hamur] HTTPS with a self-signed certificate; the browser warns until you trust .hamur/dev/cert/cert.pem"

test("hamur dev --https serves a dev certificate that a restart keeps", async () => {
  const first = await start(
    {
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`,
    },
    { args: ["--https"] },
  )
  expect(first.base.startsWith("https://localhost:")).toBe(true)
  const certFile = join(first.root, ".hamur/dev/cert/cert.pem")
  const keyFile = join(first.root, ".hamur/dev/cert/key.pem")
  const ca = await readFile(certFile, "utf8")
  const page = await fetch(first.base + "/", { tls: { ca }, headers: { accept: "text/html" } })
  expect(page.status).toBe(200)
  await until(
    async () => first.output().split(HTTPS_NOTICE).length - 1,
    (count) => count === 1,
    "the HTTPS notice",
    first.output,
  )
  if (process.platform !== "win32") expect((await stat(keyFile)).mode & 0o777).toBe(0o600)
  const x509 = new X509Certificate(ca)
  expect(x509.subjectAltName).toContain("DNS:localhost")
  expect(x509.subjectAltName).toContain("IP Address:127.0.0.1")
  const days = (new Date(x509.validTo).getTime() - Date.now()) / 86_400_000
  // real clock: the 30-day lifetime of the certificate is the behaviour under test; the window is hours wide
  expect(days).toBeGreaterThan(29.9)
  expect(days).toBeLessThanOrEqual(30)
  await stopProcess(first.proc)

  await writeFile(
    join(first.root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { https: true } }));\n`,
  )
  const second = spawnDev(first.root)
  const base = await until(
    async () => second.output().match(/Local: (\S+)\/\n/)?.[1],
    (value) => value !== undefined,
    "the restarted dev server",
    second.output,
    30_000,
  )
  expect(new X509Certificate(await readFile(certFile, "utf8")).fingerprint256).toBe(x509.fingerprint256)
  expect((await fetch(base + "/api/hello", { tls: { ca } })).status).toBe(200)
}, 90_000)

test.skipIf(process.platform === "win32")(
  "the dev certificate is written anew for other names or with less than a day left (skipped on Windows: POSIX file modes)",
  async () => {
    const dir = join(await mkdtemp(join(tmpdir(), "hamur-dev-cert-")), "cert")
    roots.push(dirname(dir))
    const fingerprint = async () => new X509Certificate(await readFile(join(dir, "cert.pem"), "utf8")).fingerprint256
    const now = new Date()
    expect((await ensureDevCertificate({ dir, names: devCertificateNames("localhost"), now })).created).toBe(true)
    expect((await stat(join(dir, "key.pem"))).mode & 0o777).toBe(0o600)
    const made = await fingerprint()
    expect((await ensureDevCertificate({ dir, names: devCertificateNames("localhost"), now })).created).toBe(false)
    expect(await fingerprint()).toBe(made)

    expect((await ensureDevCertificate({ dir, names: devCertificateNames("dev.example.test"), now })).created).toBe(
      true,
    )
    const renamed = await fingerprint()
    expect(renamed).not.toBe(made)
    expect(new X509Certificate(await readFile(join(dir, "cert.pem"), "utf8")).subjectAltName).toContain(
      "DNS:dev.example.test",
    )

    const late = new Date(now.getTime() + 29.5 * 86_400_000)
    expect(
      (await ensureDevCertificate({ dir, names: devCertificateNames("dev.example.test"), now: late })).created,
    ).toBe(true)
    expect(await fingerprint()).not.toBe(renamed)

    await writeFile(join(dir, "cert.pem"), "not a certificate")
    expect((await ensureDevCertificate({ dir, names: devCertificateNames("dev.example.test"), now })).created).toBe(
      true,
    )

    const key = await readFile(join(dir, "key.pem"), "utf8")
    await writeFile(join(dir, "key.pem"), key.slice(0, 60), { mode: 0o600 })
    expect((await ensureDevCertificate({ dir, names: devCertificateNames("dev.example.test"), now })).created).toBe(
      true,
    )

    await chmod(join(dir, "key.pem"), 0o644)
    expect((await ensureDevCertificate({ dir, names: devCertificateNames("dev.example.test"), now })).created).toBe(
      true,
    )
    expect((await stat(join(dir, "key.pem"))).mode & 0o777).toBe(0o600)

    await chmod(dir, 0o755)
    await ensureDevCertificate({ dir, names: devCertificateNames("dev.example.test"), now })
    expect((await stat(dir)).mode & 0o777).toBe(0o700)
    expect(existsSync(join(dir, ".lock"))).toBe(false)
  },
)

test("app.trailingSlash: redirect applies in hamur dev", async () => {
  const { base } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { trailingSlash: "redirect" } }));\n`,
    "app/pages/about.ts": `export default () => "<h1>about</h1>";\n`,
  })
  const response = await fetch(`${base}/about/`, { redirect: "manual", headers: { accept: "text/html" } })
  expect(response.status).toBe(308)
  expect(response.headers.get("location")).toBe("/about")
}, 60_000)

test("build.define reaches the client bundle of hamur dev", async () => {
  const { base } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", build: { define: { __DEV_DEFINE__: JSON.stringify("defined-value") } } }));\n`,
    "app/pages/index.ts": `declare const __DEV_DEFINE__: string | undefined;\nexport default () => \`<h1>\${typeof __DEV_DEFINE__ === "string" ? __DEV_DEFINE__ : "fallback-value"}</h1>\`;\n`,
  })
  const html = await (await fetch(base, { headers: { accept: "text/html" } })).text()
  expect(html).toContain("defined-value")
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]!)
  const client = (await Promise.all(scripts.map(async (src) => (await fetch(new URL(src, base))).text()))).join("\n")
  expect(client).toContain('"defined-value"')
  expect(client).not.toContain("fallback-value")
}, 60_000)

const lockOf = async (root: string, buildDir = ".hamur") =>
  JSON.parse(await readFile(join(root, buildDir, "dev.lock"), "utf8")) as { url?: string; mcp?: string }

/** A config that writes the pid of each process that evaluates it to `pids.log`. */
const loggedConfig = (config: string) =>
  `import { appendFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { defineConfig } from ${DEFINE_CONFIG}\nappendFileSync(join(import.meta.dir, "pids.log"), process.pid + "\\n");\nexport default defineConfig(() => (${config}));\n`
const evaluatedBy = async (root: string) =>
  (await readFile(join(root, "pids.log"), "utf8")).trim().split("\n").map(Number)

test("an edit of build.define and app.baseURL while hamur dev runs reaches the client bundle and the dev lock", async () => {
  const config = (value: string, baseURL: string) =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { baseURL: "${baseURL}" }, build: { define: { __DEV_DEFINE__: JSON.stringify("${value}") } } }));\n`
  const { root, base, output } = await start({
    "hamur.config.ts": config("first-value", "/"),
    "app/pages/index.ts": `declare const __DEV_DEFINE__: string;\nexport default () => \`<h1>\${__DEV_DEFINE__} \${import.meta.env.BASE_URL}</h1>\`;\n`,
  })
  const locked = (ready: (url: string | undefined) => boolean) =>
    until(
      () => lockOf(root),
      (lock) => ready(lock.url),
      "the dev lock",
      output,
      45_000,
    )
  expect((await locked((url) => url !== undefined)).url).toBe(`${base}/`)
  await writeFile(join(root, "hamur.config.ts"), config("second-value", "/docs/"))
  const lock = await locked((url) => url !== `${base}/`)
  expect(lock).toMatchObject({ url: `${base}/docs/`, mcp: `${base}/docs/_hamur/dev/mcp` })
  const html = await (await fetch(lock.url!, { headers: { accept: "text/html" } })).text()
  expect(html).toContain("second-value /docs/")
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]!)
  const client = (await Promise.all(scripts.map(async (src) => (await fetch(new URL(src, base))).text()))).join("\n")
  expect(client).toContain('"second-value"')
  expect(client).not.toContain("first-value")
}, 90_000)

test("an edit of buildDir moves the dev lock", async () => {
  const config = (buildDir: string) =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", buildDir: "${buildDir}" }));\n`
  const { root, base, output } = await start({ "hamur.config.ts": config(".hamur") })
  await writeFile(join(root, "hamur.config.ts"), config(".hamur-next"))
  const lock = await until(
    () => lockOf(root, ".hamur-next"),
    (value) => value.url !== undefined,
    "the lock in the new buildDir",
    output,
    45_000,
  )
  expect(lock.url).toBe(`${base}/`)
  expect(existsSync(join(root, ".hamur/dev.lock"))).toBe(false)
  expect(await hello(base)).toBe(200)
}, 90_000)

test("only the runner's process evaluates the config: twice for a new bunfig, once for an unchanged app", async () => {
  const config = (value: number) =>
    loggedConfig(`{ framework: "html", build: { define: { __DEV_DEFINE__: "${value}" } } }`)
  const first = await start({ "hamur.config.ts": config(1) })
  const cold = await evaluatedBy(first.root)
  expect(cold).toHaveLength(2)
  expect(cold).not.toContain(first.proc.pid)
  await stopProcess(first.proc)

  const second = spawnDev(first.root)
  await localOf(second)
  expect(await evaluatedBy(first.root)).toHaveLength(3)
  await writeFile(join(first.root, "hamur.config.ts"), config(2))
  await until(
    async () => second.output().split("[hamur] Local:").length - 1,
    (count) => count === 2,
    "the restarted runner",
    second.output,
    45_000,
  )
  expect(await evaluatedBy(first.root)).toHaveLength(5)
}, 120_000)

test("a build.define that differs at each evaluation serves", async () => {
  const { root, base } = await start({
    "hamur.config.ts": loggedConfig(
      `{ framework: "html", build: { define: { __STARTED__: String(performance.now()) } } }`,
    ),
  })
  expect(await hello(base)).toBe(200)
  expect(await evaluatedBy(root)).toHaveLength(2)
}, 60_000)

test("a module may add to a list the config file holds, and hamur dev serves", async () => {
  const { base } = await start({
    "hamur.config.ts": `import m from "./modules/m.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nconst ignore = ["/one"];\nexport default defineConfig(() => ({ framework: "html", prerender: { ignore }, use: [m()] }));\n`,
    "modules/m.ts": `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup(options, hamur) { hamur.options.prerender.ignore.push("/two"); hamur.options.runtimeConfig.public.ignored = hamur.options.prerender.ignore; } });\n`,
    "/api/ignored": `import { useRuntimeConfig } from "hamur/server";\nexport default (event) => useRuntimeConfig(event).public;\n`,
  })
  expect(await (await fetch(`${base}/api/ignored`)).json()).toEqual({ ignored: ["/one", "/two"] })
}, 60_000)

/** A config that saves `.env` with `SAVED=two` in its evaluation number `at`, after Bun read the file. */
const savingConfig = (at: number, config: string) =>
  `import { appendFileSync, readFileSync, writeFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { defineConfig } from ${DEFINE_CONFIG}\nconst log = join(import.meta.dir, "pids.log");\nappendFileSync(log, process.pid + "\\n");\nif (readFileSync(log, "utf8").trim().split("\\n").length === ${at}) writeFileSync(join(import.meta.dir, ".env"), "SAVED=two\\n");\nexport default defineConfig(() => (${config}));\n`

const SAVED_ROUTE = { "/api/saved": `export default () => ({ saved: process.env.SAVED });\n` }
const savedOf = async (base: string) => ((await (await fetch(`${base}/api/saved`)).json()) as { saved: string }).saved
const localsOf = (output: () => string) => output().split("[hamur] Local:").length - 1

test("a save made while the last process of a start evaluates the config is read by one more", async () => {
  const { root, base } = await start({
    "hamur.config.ts": savingConfig(2, `{ framework: "html" }`),
    ".env": "SAVED=one\n",
    ...SAVED_ROUTE,
  })
  expect(await savedOf(base)).toBe("two")
  expect(await evaluatedBy(root)).toHaveLength(3)
}, 90_000)

test("a save of .env made after Bun read it and before Hamur's code runs is not lost", async () => {
  const { base } = await start({
    "hamur.config.ts": loggedConfig(`{ framework: "html" }`),
    "bunfig.toml": `preload = ["./save.ts"]\n`,
    "save.ts": `import { appendFileSync, readFileSync, writeFileSync } from "node:fs";\nimport { join } from "node:path";\nconst log = join(import.meta.dir, "preloads.log");\nif (process.env.HAMUR_DEV_RUNNER) {\n  appendFileSync(log, "run\\n");\n  if (readFileSync(log, "utf8").trim().split("\\n").length === 2) writeFileSync(join(import.meta.dir, ".env"), "SAVED=two\\n");\n}\n`,
    ".env": "SAVED=one\n",
    ...SAVED_ROUTE,
  })
  expect(await savedOf(base)).toBe("two")
}, 90_000)

test("a save made after the plan and before the runner watches restarts it", async () => {
  const { base, output } = await start({
    "hamur.config.ts": `import m from "./modules/m.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [m()] }));\n`,
    "modules/m.ts": `import { writeFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup() { writeFileSync(join(import.meta.dir, "../.env"), "SAVED=two\\n"); } });\n`,
    ".env": "SAVED=one\n",
    ...SAVED_ROUTE,
  })
  await until(
    () => savedOf(base),
    (saved) => saved === "two",
    "the saved .env",
    output,
    45_000,
  )
  expect(output()).toContain("[hamur] .env changed, restarting")
}, 90_000)

test("a config that writes app/env.ts and a module's file with the same text at each evaluation does not restart hamur dev", async () => {
  const module = `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup() {} });\n`
  const env = `import { defineEnv } from "hamur";\nexport default defineEnv({ APP_SECRET: {} });\n`
  const { root, base, output } = await start({
    "hamur.config.ts": `import { writeFileSync } from "node:fs";\nimport m from "./modules/m.ts";\n${loggedConfig(`{ framework: "html", use: [m()] }`)}writeFileSync(join(import.meta.dir, "modules/m.ts"), ${JSON.stringify(module)});\nwriteFileSync(join(import.meta.dir, "app/env.ts"), ${JSON.stringify(env)});\n`,
    "modules/m.ts": module,
    "app/env.ts": env,
    ".env": "APP_SECRET=one\n",
  })
  await Bun.sleep(3_000)
  expect(await hello(base)).toBe(200)
  expect(localsOf(output)).toBe(1)
  expect(await evaluatedBy(root)).toHaveLength(2)
}, 90_000)

test("a config that changes .env and a define of it at each evaluation serves after three processes, and does not restart", async () => {
  const { root, base, output } = await start({
    "hamur.config.ts": `import { writeFileSync } from "node:fs";\n${loggedConfig(`{ framework: "html", build: { define: { __BUILD__: JSON.stringify("build-" + process.env.APP_BUILD) } } }`)}writeFileSync(join(import.meta.dir, ".env"), "APP_BUILD=" + (Number(process.env.APP_BUILD) + 1) + "\\n");\n`,
    ".env": "APP_BUILD=1\n",
  })
  await Bun.sleep(3_000)
  expect(await hello(base)).toBe(200)
  expect(localsOf(output)).toBe(1)
  expect(await evaluatedBy(root)).toHaveLength(3)
  expect(await readFile(join(root, ".hamur/dev/bunfig.toml"), "utf8")).toContain("build-3")
}, 90_000)

test("a save made between the two processes of a start reaches the client bundle", async () => {
  const { root, base } = await start({
    "hamur.config.ts": savingConfig(
      1,
      `{ framework: "html", build: { define: { __SAVED__: JSON.stringify("saved-" + process.env.SAVED) } } }`,
    ),
    ".env": "SAVED=one\n",
    "app/pages/index.ts": `declare const __SAVED__: string;\nexport default () => \`<h1>\${__SAVED__}</h1>\`;\n`,
  })
  expect(await evaluatedBy(root)).toHaveLength(3)
  const html = await (await fetch(base, { headers: { accept: "text/html" } })).text()
  expect(html).toContain("saved-two")
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]!)
  const client = (await Promise.all(scripts.map(async (src) => (await fetch(new URL(src, base))).text()))).join("\n")
  expect(client).toContain('"saved-two"')
  expect(client).not.toContain("saved-one")
}, 90_000)

/** A config that starts a process, ends it as its own exits and writes its pid to `helpers.log`; the process ends by itself after a minute. */
const helperConfig = (after = "") =>
  `import { appendFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { defineConfig } from ${DEFINE_CONFIG}\nconst helper = Bun.spawn([process.execPath, "-e", "setTimeout(() => {}, 60000)"], { stdio: ["ignore", "ignore", "ignore"] });\nhelper.unref();\nprocess.on("exit", () => helper.kill("SIGKILL"));\nappendFileSync(join(import.meta.dir, "helpers.log"), helper.pid + "\\n");\n${after}\nexport default defineConfig(() => ({ framework: "html" }));\n`
const helpersOf = async (root: string) =>
  (await readFile(join(root, "helpers.log"), "utf8")).trim().split("\n").map(Number)
const alive = (pid: number) => {
  try {
    // A process whose parent is gone stays a zombie where nothing reaps it, as in a container.
    if (process.platform === "linux") return !readFileSync(`/proc/${pid}/stat`, "utf8").includes(") Z ")
    return process.kill(pid, 0)
  } catch {
    return false
  }
}

test.skipIf(process.platform === "win32")(
  "what the config started ends with a process that only planned (skipped on Windows: a SIGTERM ends the process at once)",
  async () => {
    const { root, proc, output } = await start({ "hamur.config.ts": helperConfig() })
    const [planned, serving] = await helpersOf(root)
    const ended = (pid: number) =>
      until(
        async () => alive(pid),
        (value) => !value,
        `the end of process ${pid}`,
        output,
      )
    await ended(planned!)
    expect(alive(serving!)).toBe(true)
    await stopProcess(proc)
    await ended(serving!)
  },
  60_000,
)

test.skipIf(process.platform === "win32")(
  "hamur dev stopped while the config is evaluated ends what the config started and starts no other process (skipped on Windows: a SIGTERM ends the process at once)",
  async () => {
    const root = await app({ "hamur.config.ts": helperConfig("await Bun.sleep(50_000);") })
    const { proc, output } = spawnDev(root)
    const [helper] = await until(
      () => helpersOf(root),
      (pids) => pids.length === 1 && pids[0]! > 0,
      "the config's process",
      output,
    )
    proc.kill("SIGTERM")
    expect(await proc.exited).toBe(0)
    await until(
      async () => alive(helper!),
      (value) => !value,
      "the end of the config's process",
      output,
    )
    expect(await helpersOf(root)).toHaveLength(1)
  },
  60_000,
)

test("a second hamur dev with other defines leaves the first one's bunfig as it was", async () => {
  const { root, base } = await start({})
  const bunfig = join(root, ".hamur/dev/bunfig.toml")
  const before = { text: await readFile(bunfig, "utf8"), mtimeMs: (await stat(bunfig)).mtimeMs }
  const second = spawnDev(root, { args: ["--set", "app.baseURL=/other/"] })
  expect(await second.proc.exited).toBe(0)
  await second.drained
  expect(second.output()).toContain(`already running at ${base}/\n`)
  expect({ text: await readFile(bunfig, "utf8"), mtimeMs: (await stat(bunfig)).mtimeMs }).toEqual(before)
  expect(await hello(base)).toBe(200)
}, 60_000)

test.skipIf(process.platform === "win32")(
  "--cpu-prof writes no profile of a process that only planned (skipped on Windows: a SIGTERM ends the process at once)",
  async () => {
    const { root, proc, output, drained } = await start(
      { "hamur.config.ts": loggedConfig(`{ framework: "html" }`) },
      { args: ["--cpu-prof"] },
    )
    const [planned, ran] = (await evaluatedBy(root)).slice(-2)
    proc.kill("SIGTERM")
    await proc.exited
    await drained
    const written = output().match(/Profile written: \S+/g) ?? []
    expect(written.some((line) => line.includes(`.${ran}.`))).toBe(true)
    expect(written.some((line) => line.includes(`.${planned}.`))).toBe(false)
  },
  90_000,
)

const ENV_APP = {
  "hamur.config.ts": `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", runtimeConfig: { secret: env("APP_SECRET") } }));\n`,
  "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ APP_SECRET: {} });\n`,
  ".env": `MY_VAR=one\nAPP_SECRET=one\n`,
  "/api/env": `import { useRuntimeConfig } from "hamur/server";\nexport default (event) => ({ my: process.env.MY_VAR, secret: useRuntimeConfig(event).secret });\n`,
}

for (const from of ["the root", "another cwd"]) {
  test(`an .env edit restarts hamur dev with the new values, started from ${from}`, async () => {
    const elsewhere = await mkdtemp(join(tmpdir(), "hamur-dev-cwd-"))
    roots.push(elsewhere)
    const { root, base, output } = await start(ENV_APP, from === "the root" ? {} : { cwd: elsewhere })
    const read = async () => (await (await fetch(`${base}/api/env`)).json()) as { my: string; secret: string }
    expect(await read()).toEqual({ my: "one", secret: "one" })
    await writeFile(join(root, ".env"), `MY_VAR=three\nAPP_SECRET=three\n`)
    await until(read, (body) => body.my === "three" && body.secret === "three", "the new .env values", output, 5_000)
    expect(output()).toContain("[hamur] .env changed, restarting")
  }, 60_000)
}

test("hamur dev --mode staging reads the mode files, restarts once after an edit of .env.staging, and has MODE staging", async () => {
  const files = {
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`,
    ".env": `MY_VAR=base\nOTHER=base\n`,
    ".env.staging": `MY_VAR=one\n`,
    ".env.development.local": `MY_VAR=development-local\nOTHER=development-local\n`,
    "/api/env": `export default () => ({ my: process.env.MY_VAR, other: process.env.OTHER, mode: import.meta.env.MODE });\n`,
  }
  const { NODE_ENV: _test, ...env } = process.env
  const { root, base, output } = await start(files, { args: ["--mode", "staging"], env })
  const read = async () =>
    (await (await fetch(`${base}/api/env`)).json()) as { my: string; other: string; mode: string }
  expect(await read()).toEqual({ my: "one", other: "development-local", mode: "staging" })
  await writeFile(join(root, ".env.staging.local"), `MY_VAR=local\n`)
  await until(read, (body) => body.my === "local", "the new .env.staging.local value", output, 5_000)
  await writeFile(join(root, ".env.staging"), `MY_VAR=two\nOTHER=two\n`)
  await until(read, (body) => body.other === "two", "the new .env.staging value", output, 5_000)
  expect(await read()).toEqual({ my: "local", other: "two", mode: "staging" })
  expect(output().split(".env.staging changed, restarting").length - 1).toBe(1)
}, 60_000)

test("a --dotenv file outside the app restarts hamur dev, also after a failed start", async () => {
  const outside = await mkdtemp(join(tmpdir(), "hamur-dev-dotenv-"))
  roots.push(outside)
  const file = join(outside, ".env.ci")
  await writeFile(file, "HAMUR_TEST_BROKEN=0\n")
  const { base, output } = await start(
    {
      "hamur.config.ts": `import { defineConfig } from "hamur"
export default defineConfig(() => {
  if (process.env.HAMUR_TEST_BROKEN === "1") throw new Error("broken by the dotenv file")
  return { framework: "html" }
})
`,
    },
    { args: ["--dotenv", file] },
  )
  await writeFile(file, "HAMUR_TEST_BROKEN=1\n")
  await until(
    async () => output(),
    (text) => text.includes("fix the error and save"),
    "the restart into the broken config",
    output,
    30_000,
  )
  await writeFile(file, "HAMUR_TEST_BROKEN=0\n")
  await until(
    async () => output().split("Local: ").length - 1,
    (count) => count === 2,
    "the server after the file is fixed",
    output,
    45_000,
  )
  expect(await hello(base)).toBe(200)
}, 100_000)

test("a broken hamur.config.ts after start keeps hamur dev alive, and the next good save serves on the same port", async () => {
  const { root, base, output, proc } = await start({})
  const config = join(root, "hamur.config.ts")
  const good = await readFile(config, "utf8")
  await writeFile(config, "export default {{{\n")
  await until(
    async () => output(),
    (text) => text.includes("fix the error and save"),
    "the broken config message",
    output,
  )
  await Bun.sleep(3_000)
  expect(proc.exitCode).toBeNull()
  // The supervisor must also notice a correction that gives it no event for hamur.config.ts.
  const alias = join(root, "corrected.txt")
  await link(config, alias)
  await writeFile(alias, good)
  await until(
    () => hello(base),
    (status) => status === 200,
    "the server after the config is fixed",
    output,
    30_000,
  )
  expect(proc.exitCode).toBeNull()
}, 60_000)

test("a restart that meets a broken hamur.config.ts prints the message once, with no Hamur frame, and serves again after the fix", async () => {
  const { root, base, output, stderr } = await start({})
  const config = join(root, "hamur.config.ts")
  const good = await readFile(config, "utf8")
  await writeFile(config, "export default {{{\n")
  await until(
    async () => output(),
    (text) => text.includes("fix the error and save"),
    "the broken config message",
    output,
  )
  const printed = stderr().split("\n")
  expect(printed.filter((line) => line.startsWith("[hamur] "))).toEqual([
    expect.stringMatching(/^\[hamur\] HAMUR_E0014 Cannot load hamur\.config\.ts:$/),
    expect.stringContaining("The dev server stopped"),
  ])
  expect(printed.some((line) => /^\s+at /.test(line))).toBe(false)
  expect(stderr()).not.toContain("Bun v")
  expect(stderr()).not.toMatch(/\bload\.ts:\d/)
  expect(stderr()).toContain("hamur.config.ts:1:17")
  await writeFile(config, good)
  await until(
    async () => output().split("Local: ").length - 1,
    (count) => count === 2,
    "the restarted runner to print Local:",
    output,
    45_000,
  )
  expect(await hello(base)).toBe(200)
  expect(output().split("Cannot load hamur.config.ts").length - 1).toBe(1)
}, 60_000)

test("a broken hamur.config.ts on a cold start ends hamur dev with exit 1", async () => {
  const root = await app({ "hamur.config.ts": "export default {{{\n" })
  const { proc } = spawnDev(root)
  expect(await proc.exited).toBe(1)
}, 30_000)

for (const [format, times] of [
  ["text", 1],
  // The annotation and the block of the step's log.
  ["github", 2],
  ["agent", 1],
  ["jsonl", 1],
] as const) {
  test(`a broken hamur.config.ts on a cold start is reported by hamur dev alone with --format ${format}`, async () => {
    const root = await app({ "hamur.config.ts": "export default {{{\n" })
    const dev = spawnDev(root, { args: ["--format", format] })
    expect(await dev.proc.exited).toBe(1)
    await dev.drained
    expect(dev.output().split("Cannot load hamur.config.ts").length - 1).toBe(times)
    expect(dev.output()).toContain("HAMUR_E0014")
    expect(dev.output()).not.toContain("start.ts")
  }, 30_000)
}

test("a server plugin that crashes right after start is not respawned in a loop; saving a file recovers", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-starts-"))
  roots.push(dir)
  const starts = join(dir, "starts.log")
  const plugin = (crash: boolean) =>
    `import { appendFileSync } from "node:fs";\nimport { definePlugin } from "hamur/server";\n\nexport default definePlugin(() => {\n  appendFileSync(${JSON.stringify(starts)}, "start\\n");\n  ${crash ? `setTimeout(() => {\n    throw new Error("late boom");\n  }, 100);` : ""}\n});\n`
  const { root, base, output } = await start({ "plugin boom": plugin(true) })
  const spawnedAt = Date.now()
  const body = await until(
    async () => {
      const response = await fetch(`${base}/api/hello`)
      return { status: response.status, text: await response.text() }
    },
    (answer) => answer.text.includes("save a file to restart it"),
    "the crash-loop answer",
    output,
  )
  expect(body).toEqual({ status: 500, text: "The server process exited with code 1; save a file to restart it" })
  await Bun.sleep(Math.max(0, 5_000 - (Date.now() - spawnedAt)))
  expect((await readFile(starts, "utf8")).split("\n").filter(Boolean).length).toBeLessThanOrEqual(2)
  await writeFile(join(root, "server/handlers/plugin_boom.ts"), plugin(false))
  await until(
    () => hello(base),
    (status) => status === 200,
    "the server after the plugin is fixed",
    output,
  )
}, 60_000)

test("a server that never becomes ready answers 503 after 10 s and logs it once", async () => {
  const { base, output } = await start({
    "plugin hang": `import { definePlugin } from "hamur/server";\n\nexport default definePlugin(async () => {\n  await new Promise(() => {});\n});\n`,
  })
  const response = await fetch(`${base}/api/hello`)
  expect(response.status).toBe(503)
  expect(await response.text()).toContain("not ready after 10 s")
  await Bun.sleep(500)
  expect(output().split("not ready after 10 s").length - 1).toBe(1)
}, 60_000)

test("a server plugin that settles after 12 s serves afterwards, without a restart", async () => {
  const { base, output } = await start({
    "plugin slow": `import { definePlugin } from "hamur/server";\n\nexport default definePlugin(async () => {\n  await Bun.sleep(12_000);\n});\n`,
  })
  expect(await hello(base)).toBe(503)
  await until(
    () => hello(base),
    (status) => status === 200,
    "the late server",
    output,
  )
  expect(output()).not.toContain("restarting")
}, 60_000)

test("with --debug a scan error in a running dev server prints its stack", async () => {
  const { root, output } = await start({}, { args: ["--debug"] })
  await writeFile(join(root, "app/pages/index.load.ts"), `export const load = () => ({});\n`)
  await until(
    async () => output(),
    (text) => text.includes("load files are gone") && /at (?:async )?(?:checkPageFiles|scanPages)/.test(text),
    "the scan error with its stack",
    output,
  )
}, 60_000)

test("a server island added while hamur dev runs is served", async () => {
  const { root, base, output } = await start({
    "hamur.config.ts": `import { defineConfig } from "hamur"\nexport default defineConfig(() => ({ framework: "html", islands: true }))\n`,
  })
  await Bun.write(join(root, "app/server-islands/Cart.ts"), `export default () => "<p>your cart</p>";\n`)
  await until(
    () => fetch(`${base}/_hamur/islands/Cart`).then((response) => response.text()),
    (text) => text.includes("your cart"),
    "the new server island",
    output,
  )
}, 60_000)

test("a busy --port is a one-line error and exit 1", async () => {
  const held = hold(0)!
  const root = await app({})
  const dev = spawnDev(root, { port: held.port })
  expect(await dev.proc.exited).toBe(1)
  await dev.drained
  expect(dev.stderr()).toBe(`error: Port ${held.port} is in use; pick another with --port\n`)
  expect(dev.output()).not.toContain("runner.ts")
  expect(dev.output()).not.toContain("EADDRINUSE")
}, 30_000)

test("a busy default port moves to the next one", async () => {
  if (!hold(3000, "localhost")) return
  const { PORT: _port, ...env } = process.env
  const root = await app({})
  let next = 3001
  while (inUse(next)) next++
  const dev = spawnDev(root, { port: false, env })
  const base = await until(
    async () => dev.output().match(/Local: (\S+)\/\n/)?.[1],
    (value) => value !== undefined,
    "the dev server",
    dev.output,
    30_000,
  )
  expect(dev.output()).toContain(`[hamur] Port 3000 is in use, using ${next}\n`)
  expect(base).toBe(`http://localhost:${next}`)
  expect(await hello(base!)).toBe(200)
}, 60_000)

for (const args of [
  ["--host", "0.0.0.0", "--port", "0"],
  ["--port", "0", "--host"],
  ["--host", "--port", "0"],
]) {
  test(`hamur dev ${args.join(" ")} listens on every interface and prints localhost and the network URLs`, async () => {
    const { base, output } = await start({}, { port: false, args })
    const port = new URL(base).port
    expect(base).toBe(`http://localhost:${port}`)
    expect(await hello(`http://127.0.0.1:${port}`)).toBe(200)
    const addresses = ipv4()
    for (const address of addresses) expect(output()).toContain(`[hamur] Network: http://${address}:${port}/`)
    // An interface address can be one this machine cannot connect to (macOS bridge101 has 192.168.147.0).
    const answers = await Promise.all(addresses.map((address) => hello(`http://${address}:${port}`).catch(() => 0)))
    if (addresses.length) expect(answers).toContain(200)
  }, 60_000)
}

const FAKE_CSS = `{ name: "fake-css", setup(build) { build.onLoad({ filter: /shared\\.css$/ }, () => ({ contents: ".shared{--shared-mark:1}", loader: "css" })); } }`

test("hamur dev builds the server with a CSS-loading plugin, and a client-only kit plugin reaches the client bundler", async () => {
  const { base, output } = await start({
    "hamur.config.ts": `import clientCss from "./modules/client-css.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [clientCss()], build: { plugins: [${FAKE_CSS}] } }));\n`,
    "modules/client-css.ts": `import { addBunPlugin, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "client-css" }, setup() { addBunPlugin({ name: "client-only-css", setup(build) { build.onLoad({ filter: /client\\.css$/ }, () => ({ contents: ".client{--client-only-mark:1}", loader: "css" })); } }, { server: false }); } });\n`,
    "app/pages/styled.ts": `import "../shared.css";\nimport "../client.css";\n\nexport default (): string => "<main>styled</main>";\n`,
    "app/shared.css": `.real{color:red}\n`,
    "app/client.css": `.real{color:blue}\n`,
  })
  expect((await fetch(`${base}/styled`, { headers: { accept: "text/html" } })).status).toBe(200)
  const stylesheets = async () => {
    const shell = await (await fetch(`${base}/_hamur/shell`)).text()
    const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
    return (
      await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${base}/_hamur/shell`))).text()))
    ).join("\n")
  }
  const css = await until(
    stylesheets,
    (text) => text.includes("--client-only-mark"),
    "the client-only plugin's CSS",
    output,
  )
  expect(css).toContain("--shared-mark")
  expect(output()).not.toContain("Multiple files share the same output path")
}, 60_000)

test("in hamur dev's client bundler, an import hook's { files } names the file", async () => {
  const { base, output } = await start({
    "hamur.config.ts": `import swap from "./modules/swap.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [swap()] }));\n`,
    "modules/swap.ts": `import { addImportHook, createResolver, defineModule } from "hamur/kit";\nconst r = createResolver(import.meta.url);\nexport default defineModule({ meta: { name: "swap" }, setup() { addImportHook({ name: "swap", target: "client", filter: { id: { files: [r.resolve("../app/real.css")] } }, resolve: () => ({ path: r.resolve("../app/swapped.css") }) }); } });\n`,
    "app/pages/styled.ts": `import "../real.css";\n\nexport default (): string => "<main>styled</main>";\n`,
    "app/real.css": `.real{--real-mark:1}\n`,
    "app/swapped.css": `.swapped{--swapped-mark:1}\n`,
  })
  expect((await fetch(`${base}/styled`, { headers: { accept: "text/html" } })).status).toBe(200)
  const stylesheets = async () => {
    const shell = await (await fetch(`${base}/_hamur/shell`)).text()
    const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
    return (
      await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${base}/_hamur/shell`))).text()))
    ).join("\n")
  }
  const css = await until(stylesheets, (text) => text.includes("--swapped-mark"), "the hook's stylesheet", output)
  expect(css).not.toContain("--real-mark")
}, 60_000)

const BLOCKED =
  'Blocked request. This host ("evil.example") is not allowed. Add it to devServer.allowedHosts in hamur.config.ts'

/** A WebSocket upgrade written by hand, so the refusal's status and body can be read. */
function rawUpgrade(
  base: string,
  path: string,
  headers: Record<string, string>,
): Promise<{ status: number; body: string }> {
  const url = new URL(base)
  const lines = [
    `GET ${path} HTTP/1.1`,
    `Host: ${url.host}`,
    "Upgrade: websocket",
    "Connection: Upgrade",
    "Sec-WebSocket-Version: 13",
    "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==",
  ]
  const request = [
    ...lines.filter(
      (line) => !Object.keys(headers).some((name) => line.toLowerCase().startsWith(`${name.toLowerCase()}:`)),
    ),
    ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`),
  ]
  return new Promise((resolve, reject) => {
    let text = ""
    const parse = () => {
      const end = text.indexOf("\r\n\r\n")
      if (end < 0) return undefined
      const head = text.slice(0, end)
      const status = Number(head.split(" ")[1])
      const length = Number(head.match(/content-length: *(\d+)/i)?.[1] ?? 0)
      const body = text.slice(end + 4)
      return status === 101 || body.length >= length ? { status, body: body.slice(0, length) } : undefined
    }
    void Bun.connect({
      hostname: url.hostname,
      port: Number(url.port),
      socket: {
        open: (socket) => void socket.write(`${request.join("\r\n")}\r\n\r\n`),
        data(socket, chunk) {
          text += chunk.toString()
          const answer = parse()
          if (answer) {
            resolve(answer)
            socket.end()
          }
        },
        close: () => reject(new Error(`the socket closed after ${JSON.stringify(text)}`)),
        error: (_socket, error) => reject(error),
      },
    }).catch(reject)
  })
}

async function answer(url: string, headers: Record<string, string> = {}) {
  const response = await fetch(url, { headers: { accept: "text/html", ...headers } })
  return { status: response.status, text: await response.text() }
}

test("hamur dev refuses a host that is not allowed on every path and lets local hosts and allowedHosts in", async () => {
  const { base, output } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { allowedHosts: [".ngrok.app"] } }));\n`,
  })
  const port = new URL(base).port
  for (const path of ["/", "/api/hello", "/_hamur/logs"])
    expect(await answer(`${base}${path}`, { host: "evil.example" })).toEqual({ status: 403, text: BLOCKED })
  const refused = await fetch(base, { headers: { host: "evil.example" } })
  expect(refused.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  expect(refused.headers.get("cache-control")).toBe("no-store")
  expect(await rawUpgrade(base, "/_hamur/reload", { Host: "evil.example" })).toEqual({ status: 403, body: BLOCKED })
  for (const host of [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`, `a.ngrok.app:${port}`]) {
    expect((await answer(`${base}/api/hello`, { host })).status).toBe(200)
    expect((await answer(base, { host })).status).toBe(200)
  }
  expect((await rawUpgrade(base, "/_hamur/reload", { Host: `a.ngrok.app:${port}` })).status).toBe(101)
  expect(output().split(BLOCKED).length - 1).toBe(1)
  expect(output()).not.toContain("hamur-dev-token")
}, 60_000)

test("hamur dev refuses cross-site requests and socket upgrades to its endpoints", async () => {
  const { base } = await start({})
  const port = new URL(base).port
  for (const origin of ["https://evil.example", "http://203.0.113.5", "https://[2001:db8::1]"]) {
    expect(await rawUpgrade(base, "/_hamur/reload", { Origin: origin })).toEqual({
      status: 403,
      body: "Cross-site request to /_hamur/reload refused",
    })
  }
  expect((await rawUpgrade(base, "/_hamur/reload", { Origin: `http://127.0.0.1:${port}` })).status).toBe(101)
  expect(await rawUpgrade(base, "/_hamur/reload", { "Sec-Fetch-Site": "cross-site" })).toEqual({
    status: 403,
    body: "Cross-site request to /_hamur/reload refused",
  })
  const opened = await new Promise<boolean>((resolve) => {
    const socket = new WebSocket(`${base.replace(/^http/, "ws")}/_hamur/reload`, {
      headers: { origin: `http://localhost:${port}` },
    } as never)
    socket.onopen = () => {
      socket.close()
      resolve(true)
    }
    socket.onerror = () => resolve(false)
  })
  expect(opened).toBe(true)
  const overlay = await fetch(`${base}/_hamur/overlay`, {
    method: "POST",
    headers: { "sec-fetch-site": "cross-site", "content-type": "application/json" },
    body: "{}",
  })
  expect(overlay.status).toBe(403)
  expect(await overlay.text()).toBe("Cross-site request to /_hamur/overlay refused")
  expect((await fetch(`${base}/_hamur/logs`, { headers: { origin: "https://evil.example" } })).status).toBe(403)
  const logs = await fetch(`${base}/_hamur/logs?once=1`, {
    headers: { origin: `http://localhost:${port}`, "sec-fetch-site": "same-origin" },
  })
  expect(logs.status).toBe(200)
  await logs.body?.cancel()
}, 60_000)

const TOKEN_LINE =
  /\[hamur\] On another device, open a URL once with \?hamur-dev-token=([A-Za-z0-9_-]{43}) to use the devtools\n/

const DEVTOOLS_APP = {
  "hamur.config.ts": `import devtools from "@hamur/devtools";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [devtools()], devServer: { allowedHosts: [".ngrok.app"] } }));\n`,
  "server/index.ts": `export { apiHello } from "./api/hello.ts";\nexport { ws } from "./routes/ws.ts";\nexport { loadIndex } from "./pages/index.ts";\nexport { loadLogBoom } from "./pages/log-boom.ts";\nexport { loadCookie } from "./pages/cookie.ts";\n`,
  "server/pages/cookie.ts": `import { defineHandler } from "hamur/server";\n\nexport const loadCookie = defineHandler({\n  method: "GET",\n  handler(_input: void, { event }) {\n    return { cookie: event.request.headers.get("cookie") ?? "" };\n  },\n});\n`,
  "app/pages/cookie.ts": `import { loadCookie } from "#server";\nimport { read, useData } from "@hamur/adapter-html";\n\nexport const reads = { sent: read(loadCookie) };\n\nexport default function Cookie(): string {\n  return \`<main><p id="cookie">[\${useData(reads).sent.cookie}]</p></main>\`;\n}\n`,
}

/** The first address of this machine that answers: an interface address can be one this machine cannot connect to. */
async function reachable(addresses: string[], port: string): Promise<string | undefined> {
  for (const address of addresses) if ((await hello(`http://${address}:${port}`).catch(() => 0)) === 200) return address
  return undefined
}

test("dev data routes take the same origin and a local request or the dev token; the token's cookie never reaches a read", async () => {
  const { base, output } = await start(DEVTOOLS_APP, { port: false, args: ["--host", "0.0.0.0", "--port", "0"] })
  const port = new URL(base).port
  const local = `http://127.0.0.1:${port}`
  const token = (await until(
    async () => output().match(TOKEN_LINE)?.[1],
    (value) => value !== undefined,
    "the dev token line",
    output,
  ))!
  const cookie = `hamur-dev-${port}=${devCookieValue(token, Number(port))}`
  const tabs = "/_hamur/devtools/api/tabs"

  const status = (url: string, headers: Record<string, string> = {}) =>
    fetch(url, { headers, redirect: "manual" }).then(
      async (response) => (await response.body?.cancel(), response.status),
    )
  const needsToken = (path: string) =>
    `${path} needs the dev token on this device; open a URL with ?hamur-dev-token=<token> as hamur dev printed it`

  const tabsAnswer = await fetch(`${local}${tabs}`)
  expect(tabsAnswer.status).toBe(200)
  expect(await tabsAnswer.json()).toEqual({
    tabs: [
      { name: "overview", title: "Overview", icon: TAB_ICONS.overview, view: { type: "module" }, module: "devtools" },
      { name: "pages", title: "Pages", icon: TAB_ICONS.pages, view: { type: "module" }, module: "devtools" },
      {
        name: "payload",
        title: "Payload and state",
        icon: TAB_ICONS.payload,
        view: { type: "module" },
        module: "devtools",
      },
      { name: "config", title: "Config", icon: TAB_ICONS.config, view: { type: "module" }, module: "devtools" },
      {
        name: "server-routes",
        title: "Server routes",
        icon: TAB_ICONS["server-routes"],
        view: { type: "module" },
        module: "devtools",
      },
      { name: "storage", title: "Storage", icon: TAB_ICONS.storage, view: { type: "module" }, module: "devtools" },
      { name: "assets", title: "Assets", icon: TAB_ICONS.assets, view: { type: "module" }, module: "devtools" },
      { name: "tasks", title: "Tasks", icon: TAB_ICONS.tasks, view: { type: "module" }, module: "devtools" },
      { name: "timeline", title: "Timeline", icon: TAB_ICONS.timeline, view: { type: "module" }, module: "devtools" },
      { name: "plugins", title: "Plugins", icon: TAB_ICONS.plugins, view: { type: "module" }, module: "devtools" },
      { name: "modules", title: "Modules", icon: TAB_ICONS.modules, view: { type: "module" }, module: "devtools" },
      { name: "inspect", title: "Inspect", icon: TAB_ICONS.inspect, view: { type: "module" }, module: "devtools" },
      { name: "analyze", title: "Analyze", icon: TAB_ICONS.analyze, view: { type: "module" }, module: "devtools" },
      {
        name: "terminals",
        title: "Terminals and logs",
        icon: TAB_ICONS.terminals,
        view: { type: "module" },
        module: "devtools",
      },
      { name: "audit", title: "Audit", icon: TAB_ICONS.audit, view: { type: "module" }, module: "devtools" },
      { name: "seo", title: "SEO", icon: TAB_ICONS.seo, view: { type: "module" }, module: "devtools" },
    ],
    apps: [{ name: "locator", title: "Open component source", icon: LOCATOR_ICON, module: "devtools" }],
  })
  for (const headers of [
    { "x-forwarded-for": "203.0.113.9" },
    { host: `a.ngrok.app:${port}` },
    { host: `localhost:${port}`, via: "1.1 nginx" },
    { host: `localhost:${port}`, "cf-connecting-ip": "203.0.113.9" },
  ] as Record<string, string>[]) {
    const refused = await fetch(`${local}${tabs}`, { headers })
    expect({ headers, status: refused.status, text: await refused.text() }).toEqual({
      headers,
      status: 403,
      text: needsToken(tabs),
    })
    expect(await status(`${local}${tabs}`, { ...headers, cookie })).toBe(200)
  }

  const cross = await fetch(`${local}${tabs}`, { headers: { origin: "http://localhost:5173" } })
  expect({ status: cross.status, text: await cross.text() }).toEqual({
    status: 403,
    text: `Cross-site request to ${tabs} refused`,
  })

  const wrong = await fetch(`${local}/?hamur-dev-token=nope`, { redirect: "manual" })
  expect({ status: wrong.status, text: await wrong.text() }).toEqual({ status: 403, text: "Wrong dev token" })
  const handed = await fetch(`${local}/cookie?a=1&hamur-dev-token=${token}`, { redirect: "manual" })
  expect(handed.status).toBe(303)
  expect(handed.headers.get("location")).toBe("/cookie?a=1")
  expect(handed.headers.get("set-cookie")).toBe(`${cookie}; Path=/; HttpOnly; SameSite=Strict`)
  const offsite = await fetch(`${local}//evil.example/x?y=2&hamur-dev-token=${token}`, { redirect: "manual" })
  expect(offsite.headers.get("location")).toBe("/evil.example/x?y=2")
  expect(handed.headers.get("referrer-policy")).toBe("no-referrer")

  expect(
    await status(`${local}${tabs}`, { "x-forwarded-for": "203.0.113.9", cookie: `hamur-dev-${port}=${token}` }),
  ).toBe(403)

  const page = await (
    await fetch(`${local}/cookie`, {
      headers: { accept: "text/html", cookie: `theme=dark; ${cookie}; hamur-dev-1=other` },
    })
  ).text()
  expect(page).toContain("[theme=dark]")
  expect(page).not.toContain("hamur-dev-")
  expect(await (await fetch(`${local}/_hamur/logs?once=1`)).text()).not.toContain(token)

  const lan = await reachable(ipv4(), port)
  expect(lan).toBeDefined()
  const remote = `http://${lan}:${port}`
  for (const path of [tabs, "/_hamur/devtools/", "/_hamur/logs?once=1"]) {
    const refused = await fetch(`${remote}${path}`)
    expect({ path, status: refused.status, text: await refused.text() }).toEqual({
      path,
      status: 403,
      text: needsToken(path.split("?")[0]!),
    })
    expect({ path, status: await status(`${remote}${path}`, { cookie }) }).toEqual({ path, status: 200 })
  }
  const overlay = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Error: x", stack: "" }),
  }
  expect((await fetch(`${remote}/_hamur/overlay`, overlay)).status).toBe(403)
  expect(
    (await fetch(`${remote}/_hamur/overlay`, { ...overlay, headers: { ...overlay.headers, cookie } })).status,
  ).toBe(200)
  expect((await rawUpgrade(remote, "/_hamur/reload?devtools=1", {})).status).toBe(403)
  expect((await rawUpgrade(remote, "/_hamur/reload?devtools=1", { Cookie: cookie })).status).toBe(101)
  expect((await rawUpgrade(remote, "/_hamur/reload", {})).status).toBe(101)
  expect(await hello(remote)).toBe(200)
  expect(output()).toContain(`[hamur] Refused ${tabs} from `)
}, 60_000)

test("a request that sends a traceparent leaves its server spans under that trace in api/spans, and api/hooks lists the build and server hooks", async () => {
  const { base, output } = await start(DEVTOOLS_APP)
  const trace = "0af7651916cd43dd8448eb211c80319c"
  const parent = "b7ad6b7169203331"
  expect(await hello(base)).toBe(200)
  const answer = await fetch(`${base}/api/hello`, { headers: { traceparent: `00-${trace}-${parent}-01` } })
  expect(answer.status).toBe(200)
  expect(answer.headers.get("traceparent")).toBeNull()
  const spans = await until(
    async () =>
      (await (await fetch(`${base}/_hamur/devtools/api/spans?trace=${trace}`)).json()) as Array<{
        traceId: string
        parentSpanId?: string
        kind: string
        name: string
      }>,
    (rows) => rows.length > 0,
    "the server span",
    output,
  )
  expect(spans[0]).toMatchObject({ traceId: trace, parentSpanId: parent, kind: "server", name: "GET /api/hello" })

  const missing = await fetch(`${base}/_hamur/devtools/api/spans`)
  expect({ status: missing.status, body: await missing.json() }).toEqual({
    status: 400,
    body: { error: "The trace query parameter is missing" },
  })
  const unknown = await fetch(`${base}/_hamur/devtools/api/spans?trace=${"f".repeat(32)}`)
  expect(await unknown.json()).toEqual([])

  const hooks = (await (await fetch(`${base}/_hamur/devtools/api/hooks`)).json()) as Array<{
    hook: string
    kind: string
    calls: number
    totalMs: number
  }>
  expect(hooks.some((row) => row.kind === "build" && row.calls > 0 && row.totalMs >= 0)).toBe(true)
  expect(hooks.some((row) => row.kind === "server" && row.hook === "request")).toBe(true)
}, 60_000)

for (const preset of ["bun", "node", "static"]) {
  test(`hamur preview of the ${preset} preset refuses a host that is not allowed and lets local hosts and allowedHosts in`, async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, devServer: { allowedHosts: [".ngrok.app"] } }));`,
    )
    roots.push(app.root)
    await build(await createContext({ rootDir: app.root }))
    const proc = Bun.spawn([process.execPath, CLI, "preview", app.root, "--port", "0", "--host", "127.0.0.1"], {
      env: cliEnv(),
      stdout: "pipe",
      stderr: "pipe",
    })
    procs.push(proc)
    let text = ""
    void (async () => {
      for await (const chunk of proc.stdout) text += new TextDecoder().decode(chunk)
    })()
    const base = (await until(
      async () => text.match(/➜ Local: (\S+)\//)?.[1],
      (value) => value !== undefined,
      "hamur preview",
      () => text,
    ))!
    const port = new URL(base).port
    const refused = await fetch(`${base}/`, { headers: { host: "evil.example" } })
    expect(refused.status).toBe(403)
    expect(refused.headers.get("cache-control")).toBe("no-store")
    expect(await refused.text()).toBe(BLOCKED)
    const malformed = await answer(`${base}/`, { host: `a_b.evil.example:${port}` })
    expect(malformed).toEqual({ status: 403, text: BLOCKED.replace("evil.example", "a_b.evil.example") })
    for (const host of [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`, `a.ngrok.app:${port}`]) {
      const response = await answer(`${base}/`, { host })
      expect(response.status).toBe(200)
      expect(response.text).toContain("<h1>home</h1>")
    }
  }, 60_000)
}

test("a built server started without hamur preview answers any host", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  roots.push(app.root)
  await build(await createContext({ rootDir: app.root }))
  const port = freePort()
  const { HAMUR_PREVIEW_HOSTS: _hosts, ...env } = process.env
  const proc = Bun.spawn([process.execPath, join(app.root, ".output/server/index.mjs")], {
    cwd: app.root,
    env: { ...env, PORT: String(port), HOST: "127.0.0.1" },
    stdout: "ignore",
    stderr: "ignore",
  })
  procs.push(proc)
  const response = await until(
    () => answer(`http://127.0.0.1:${port}/`, { host: "evil.example" }),
    (result) => result.status !== 0,
    "the built server",
    () => "",
  )
  expect(response.status).toBe(200)
  expect(response.text).toContain("<h1>home</h1>")
}, 60_000)

async function recorder(): Promise<{ script: string; opened: () => string[] }> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-open-"))
  roots.push(dir)
  const script = join(dir, "browser.sh")
  const log = join(dir, "opened.txt")
  await writeFile(script, `#!/bin/sh\necho "$1" >> ${log}\n`)
  await chmod(script, 0o755)
  return { script, opened: () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []) }
}

test.skipIf(process.platform === "win32")(
  "--open=/about opens the Local: URL plus the path once, and not again after a restart (skipped on Windows: the opener is a sh script)",
  async () => {
    const { script, opened } = await recorder()
    const { root, base, output } = await start(
      {},
      { args: ["--open=/about"], env: { ...process.env, BROWSER: script } },
    )
    await until(
      async () => opened(),
      (lines) => lines.length === 1,
      "the opener",
      output,
    )
    expect(opened()).toEqual([`${base}/about`])
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", type: "module" }))
    await until(
      async () => output().split("[hamur] Local:").length - 1,
      (count) => count === 2,
      "the restarted runner",
      output,
      45_000,
    )
    await Bun.sleep(1000)
    expect(opened()).toEqual([`${base}/about`])
  },
  90_000,
)

test.skipIf(process.platform === "win32")(
  "devServer.open true opens / and a bare --open overrides a path in the config (skipped on Windows: the opener is a sh script)",
  async () => {
    const first = await recorder()
    const config = (open: string) =>
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { open: ${open} } }));\n`
    const started = await start(
      { "hamur.config.ts": config("true") },
      { env: { ...process.env, BROWSER: first.script } },
    )
    await until(
      async () => first.opened(),
      (lines) => lines.length === 1,
      "the opener",
      started.output,
    )
    expect(first.opened()).toEqual([`${started.base}/`])
    const second = await recorder()
    const flag = await start(
      { "hamur.config.ts": config('"/about"') },
      { args: ["--open"], env: { ...process.env, BROWSER: second.script } },
    )
    await until(
      async () => second.opened(),
      (lines) => lines.length === 1,
      "the opener",
      flag.output,
    )
    expect(second.opened()).toEqual([`${flag.base}/`])
  },
  90_000,
)

test("--open without a leading slash and --qr without a wildcard host fail before anything serves", async () => {
  const root = await app({})
  const open = spawnDev(root, { args: ["--open=about"] })
  expect(await open.proc.exited).toBe(2)
  await open.drained
  expect(open.stderr()).toContain('error: HAMUR_E0072 --open must be a path starting with "/" (got "about")')
  const qr = spawnDev(root, { args: ["--qr"] })
  expect(await qr.proc.exited).toBe(1)
  await qr.drained
  expect(qr.stderr()).toContain(
    'error: HAMUR_E1312 --qr needs a wildcard host; pass --host or set devServer.host to "0.0.0.0"',
  )
  expect(`${open.output()}${qr.output()}`).not.toContain("Local:")
}, 60_000)

test("--qr with --host prints the QR code of the first Network: URL after the Network: lines", async () => {
  if (ipv4().length === 0) return
  const { output } = await start({}, { args: ["--host", "--qr"] })
  const network = await until(async () => output().match(/Network: (\S+)\n/)?.[1], Boolean, "the Network: line", output)
  const qr = qrLines(network!)
    .map((line) => "[hamur] " + line)
    .join("\n")
  expect(
    await until(
      async () => output(),
      (text) => text.includes(qr),
      "the QR code",
      output,
    ),
  ).toContain(qr)
}, 60_000)

test("a route rule's headers are on a page, a public file and an imported asset", async () => {
  const { base } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", routeRules: { "/**": { headers: { "cross-origin-opener-policy": "same-origin" } } } }));\n`,
    "public/note.txt": "note",
    "app/logo.svg": `<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>`,
    "app/pages/img.ts": 'import logo from "../logo.svg";\n\nexport default (): string => `<img src="${logo}">`;\n',
  })
  const page = await fetch(`${base}/img`, { headers: { accept: "text/html" } })
  expect(page.headers.get("cross-origin-opener-policy")).toBe("same-origin")
  const asset = (await page.text()).match(/\/_hamur\/logo-[0-9a-f]{8}\.svg/)![0]
  const file = await fetch(`${base}/note.txt`)
  expect([file.status, file.headers.get("cross-origin-opener-policy"), await file.text()]).toEqual([
    200,
    "same-origin",
    "note",
  ])
  const imported = await fetch(`${base}${asset}`)
  expect([imported.status, imported.headers.get("cross-origin-opener-policy")]).toEqual([200, "same-origin"])
}, 60_000)

test("app.origin prints Public:, admits its host and counts its origin as same-site", async () => {
  const { base, output } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { origin: "https://dev.example.test" } }));\n`,
  })
  await until(
    async () => output(),
    (text) => text.includes("[hamur] Public: https://dev.example.test"),
    "the Public: line",
    output,
  )
  expect((await answer(`${base}/api/hello`, { host: "dev.example.test" })).status).toBe(200)
  expect((await answer(`${base}/api/hello`, { host: "other.example.test" })).status).toBe(403)
  const overlay = (origin: string) =>
    fetch(`${base}/_hamur/overlay`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: "{}",
    })
  expect((await overlay("https://dev.example.test")).status).not.toBe(403)
  expect((await overlay("https://other.example.test")).status).toBe(403)
}, 60_000)

async function bundleOf(base: string): Promise<string> {
  const shell = await (await fetch(`${base}/_hamur/shell`)).text()
  const path = shell.match(/\/_bun\/client\/[^"'\s)]+/)?.[0]
  if (!path) throw new Error(`the shell names no /_bun/client/ file: ${shell.slice(0, 500)}`)
  return path
}

test("a host in devServer.allowedHosts gets the client bundles and the reload socket from Bun, and no other host does", async () => {
  const { base } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { allowedHosts: [".ngrok.app"] } }));\n`,
  })
  const port = new URL(base).port
  const bundle = await bundleOf(base)
  const status = async (host: string) => (await fetch(`${base}${bundle}`, { headers: { host } })).status
  expect(await status(`a.ngrok.app:${port}`)).toBe(200)
  expect(await status(`localhost:${port}`)).toBe(200)
  expect(await status(`evil.example:${port}`)).toBe(403)
  const socket = (host: string) =>
    rawUpgrade(base, "/_bun/hmr", { Host: host, Origin: `http://${host}` }).then((answer) => answer.status)
  expect(await socket(`a.ngrok.app:${port}`)).toBe(101)
  expect(await socket(`evil.example:${port}`)).toBe(403)
}, 60_000)

test("the host of app.origin gets the client bundles and the reload socket from Bun when its Host and Origin agree", async () => {
  const { base } = await start({
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { origin: "https://dev.example.test" } }));\n`,
  })
  const bundle = await bundleOf(base)
  expect((await fetch(`${base}${bundle}`, { headers: { host: "dev.example.test" } })).status).toBe(200)
  expect(
    (await rawUpgrade(base, "/_bun/hmr", { Host: "dev.example.test", Origin: "https://dev.example.test" })).status,
  ).toBe(101)
  expect((await rawUpgrade(base, "/_bun/hmr", { Host: "localhost", Origin: "https://dev.example.test" })).status).toBe(
    403,
  )
}, 60_000)

const CLEAR = "\x1b[2J\x1b[3J\x1b[H"

/** The environment of one reader: a person's terminal by default, an agent with `AGENT`. */
function reader(extra: Record<string, string> = {}): Record<string, string> {
  const { AI_AGENT: _agent, CLAUDECODE: _claude, HAMUR_FORMAT: _format, ...env } = process.env
  return { ...env, CI: "false", ...extra } as Record<string, string>
}

/** Runs `hamur dev` on a pseudo-terminal until `done` matches what it wrote, then stops it. */
async function onTerminal(root: string, args: string[], env: Record<string, string>, done: (text: string) => boolean) {
  let text = ""
  const decoder = new TextDecoder()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(freePort()), ...args], {
    cwd: root,
    env,
    terminal: { data: (_terminal, data) => void (text += decoder.decode(data)) },
  })
  procs.push(proc)
  try {
    await until(
      async () => text,
      done,
      "the dev server",
      () => text,
      30_000,
    )
    await Bun.sleep(500)
    return text
  } finally {
    proc.terminal?.close()
  }
}

test("under an agent on a terminal, dev prints the Dev MCP line and the next line, and no shortcut hint", async () => {
  const root = await app({})
  const text = await onTerminal(root, [], reader({ CLAUDECODE: "1", NO_COLOR: "1" }), (seen) =>
    seen.includes("returns once the server serves"),
  )
  const local = text.indexOf("[hamur] Local: ")
  const mcp = text.search(/\[hamur\] Dev MCP: http:\/\/localhost:\d+\/_hamur\/dev\/mcp\r?\n/)
  const next = text.indexOf(
    "next: hamur dev --background   (returns once the server serves; hamur dev logs and hamur dev stop follow it)",
  )
  expect(local).toBeGreaterThanOrEqual(0)
  expect(mcp).toBeGreaterThan(local)
  expect(next).toBeGreaterThan(mcp)
  expect(text).not.toContain("press h + enter")
}, 60_000)

test("under an agent, devServer.mcp false leaves out the Dev MCP line", async () => {
  const root = await app({})
  const text = await onTerminal(
    root,
    ["--set", "devServer.mcp=false"],
    reader({ CLAUDECODE: "1", NO_COLOR: "1" }),
    (seen) => seen.includes("returns once the server serves"),
  )
  expect(text).toContain("[hamur] Local: ")
  expect(text).not.toContain("Dev MCP")
}, 60_000)

test("a person's terminal gets the shortcut hint and no Dev MCP line or next line", async () => {
  const root = await app({})
  const text = await onTerminal(root, [], reader({ NO_COLOR: "1" }), (seen) => seen.includes("press h + enter"))
  expect(text).not.toContain("Dev MCP")
  expect(text).not.toContain("next:")
}, 60_000)

test("--clear-screen under an agent writes no escape on a restart", async () => {
  const root = await app({})
  let text = ""
  const decoder = new TextDecoder()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(freePort()), "--clear-screen"], {
    cwd: root,
    env: reader({ CLAUDECODE: "1", NO_COLOR: "1" }),
    terminal: { data: (_terminal, data) => void (text += decoder.decode(data)) },
  })
  procs.push(proc)
  try {
    const locals = () => text.split("Local:").length - 1
    await until(
      async () => locals(),
      (count) => count === 1,
      "the dev server",
      () => text,
      30_000,
    )
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", type: "module" }))
    await until(
      async () => locals(),
      (count) => count === 2,
      "the restarted runner",
      () => text,
      45_000,
    )
    expect(text).not.toContain(CLEAR)
  } finally {
    proc.terminal?.close()
  }
}, 120_000)

test("--clear-screen with --format jsonl writes no escape on a terminal", async () => {
  const root = await app({})
  let text = ""
  const decoder = new TextDecoder()
  const proc = Bun.spawn(
    [process.execPath, CLI, "dev", root, "--port", String(freePort()), "--clear-screen", "--format", "jsonl"],
    {
      cwd: root,
      env: reader({ NO_COLOR: "1" }),
      terminal: { data: (_terminal, data) => void (text += decoder.decode(data)) },
    },
  )
  procs.push(proc)
  try {
    const locals = () => text.split("Local:").length - 1
    await until(
      async () => locals(),
      (count) => count === 1,
      "the dev server",
      () => text,
      30_000,
    )
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", type: "module" }))
    await until(
      async () => locals(),
      (count) => count === 2,
      "the restarted runner",
      () => text,
      45_000,
    )
    expect(text).not.toContain(CLEAR)
  } finally {
    proc.terminal?.close()
  }
}, 120_000)

test.skipIf(process.platform === "win32")(
  "--format jsonl writes start, log records and end on stdout (skipped on Windows: a SIGTERM ends the process at once)",
  async () => {
    const root = await app({})
    const dev = spawnDev(root, { args: ["--format", "jsonl"], env: reader() })
    await until(
      async () => dev.output(),
      (text) => text.includes("Local: "),
      "the Local record",
      dev.output,
      30_000,
    )
    await stopProcess(dev.proc)
    await dev.drained
    const lines = dev
      .output()
      .trimEnd()
      .split("\n")
      .filter((line) => line.startsWith("{"))
      .map((line) => JSON.parse(line) as { type: string; msg?: string })
    expect([lines[0]!.type, lines.at(-1)!.type]).toEqual(["start", "end"])
    expect(lines.find((line) => line.type === "log" && line.msg?.startsWith("Local: http://"))).toBeDefined()
    expect(lines.every((line) => ["start", "log", "diagnostic", "next", "end"].includes(line.type))).toBe(true)
  },
  60_000,
)

test.skipIf(process.platform === "win32")(
  "devServer.open=true in a home rc opens / once, and --config's file restarts hamur dev when it changes (skipped on Windows: the opener is a sh script)",
  async () => {
    const { script, opened } = await recorder()
    const home = await mkdtemp(join(tmpdir(), "hamur-dev-home-"))
    roots.push(home)
    await writeFile(join(home, ".hamurrc"), "# mine\ndevServer.open=true\n")
    const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`
    const { root, base, output } = await start(
      { "hamur.dev.config.ts": config },
      { args: ["--config", "hamur.dev.config.ts"], env: { ...process.env, HOME: home, BROWSER: script } },
    )
    await until(
      async () => opened(),
      (lines) => lines.length === 1,
      "the opener",
      output,
    )
    expect(opened()).toEqual([`${base}/`])
    await writeFile(join(root, "hamur.dev.config.ts"), config + "// edited\n")
    await until(
      async () => output().split("[hamur] Local:").length - 1,
      (count) => count === 2,
      "the restarted runner",
      output,
      45_000,
    )
    await Bun.sleep(1000)
    expect(opened()).toEqual([`${base}/`])
  },
  90_000,
)

test.skipIf(process.platform === "win32")(
  "--clear-screen clears a terminal before a restarted runner, not on the first start and not under a pipe (skipped on Windows: the console redraws what it is sent in its own sequences)",
  async () => {
    const root = await app({})
    let text = ""
    const decoder = new TextDecoder()
    const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(freePort()), "--clear-screen"], {
      cwd: root,
      env: reader({ NO_COLOR: "1" }),
      terminal: { data: (_terminal, data) => void (text += decoder.decode(data)) },
    })
    procs.push(proc)
    try {
      await until(
        async () => text.split("Local:").length - 1,
        (count) => count === 1,
        "the dev server",
        () => text,
        30_000,
      )
      expect(text).not.toContain(CLEAR)
      await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", type: "module" }))
      await until(
        async () => text.split("Local:").length - 1,
        (count) => count === 2,
        "the restarted runner",
        () => text,
        45_000,
      )
      expect(text.split(CLEAR)).toHaveLength(2)
      expect(text.indexOf(CLEAR)).toBeLessThan(text.lastIndexOf("Local:"))
    } finally {
      proc.terminal?.close()
    }

    const piped = await start({}, { args: ["--clear-screen"] })
    await writeFile(join(piped.root, "package.json"), JSON.stringify({ name: "app", type: "module" }))
    await until(
      async () => piped.output().split("[hamur] Local:").length - 1,
      (count) => count === 2,
      "the restarted runner",
      piped.output,
      45_000,
    )
    expect(piped.output()).not.toContain(CLEAR)
  },
  120_000,
)
