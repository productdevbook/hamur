import { rmSync } from "node:fs"
import { chmod, mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, relative, resolve, sep } from "node:path"
import { devCertificateNames, ensureDevCertificate } from "../../dev/cert.ts"
import { devCertDir, devTls } from "../../dev/tls.ts"
import { cpuProfArgs, type CpuProf } from "../cpu-prof.ts"
import { openPathFlag, openUrl } from "../open.ts"
import { loadConfig, type ConfigFlags } from "../../config/load.ts"
import { noting, serveError } from "../../presets/bun-error.ts"
import { executableName } from "../../presets/bun-compile-output.ts"
import type { ResolvedConfig } from "../../config/types.ts"
import { checksOf, getPreset, loadPreset, type Preset } from "../../presets/index.ts"
import { builtPublicDir } from "../../presets/cloudflare-output.ts"
import { PREVIEW_HOSTS_ENV, refuseHost, type HostOptions } from "../../dev/hosts.ts"
import { isWildcardHost, networkUrls, serveOnPort } from "../../dev/listen.ts"
import { ArchiveError, readArchiveFiles } from "../../shared/archive-fetch.ts"
import { servePublic, type StaticFile } from "../../shared/static.ts"
import { CliError, defineCommand, type OptionValues } from "../types.ts"
import type { Output } from "../output.ts"

const localURL = (hostname: string | undefined, port: number, secure = false) =>
  `${secure ? "https" : "http"}://${!hostname || isWildcardHost(hostname) ? "localhost" : hostname}:${port}/`

function announce(out: Output, hostname: string | undefined, port: number, secure: boolean): void {
  out.line(`➜ Local: ${localURL(hostname, port, secure)}`)
  if (isWildcardHost(hostname))
    for (const url of networkUrls(secure ? "https:" : "http:", port)) out.line(`➜ Network: ${url}`)
}

const SELF_SIGNED = { rejectUnauthorized: false }

const previewError = serveError()

/** The dev certificate for `devServer.https: true`, written if missing, with the line that says how to trust it. */
async function previewCertificate(config: ResolvedConfig, hostname: string | undefined, out: Output) {
  const dir = devCertDir(config.buildDir)
  const made = await ensureDevCertificate({ dir, names: devCertificateNames(hostname ?? config.devServer.host) })
  out.line(
    "[hamur] HTTPS with a self-signed certificate; the browser warns until you trust " +
      relative(config.rootDir, made.cert).split(sep).join("/"),
  )
  return made
}

/** The two files `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` point at: the dev certificate, a path of the config, or PEM text written 0600 into `temp`. */
async function previewTlsFiles(
  config: ResolvedConfig,
  hostname: string | undefined,
  out: Output,
  temp: string,
): Promise<{ key: string; cert: string }> {
  const https = config.devServer.https
  if (https === true) return previewCertificate(config, hostname, out)
  devTls(https, config.rootDir, devCertDir(config.buildDir))
  const { key, cert } = https as { key: string; cert: string }
  const file = async (name: string, value: string) => {
    if (!value.includes("-----BEGIN")) return resolve(config.rootDir, value)
    await mkdir(temp, { recursive: true, mode: 0o700 })
    const path = join(temp, name)
    await writeFile(path, value, { mode: 0o600 })
    await chmod(path, 0o600)
    return path
  }
  return { key: await file("key.pem", key), cert: await file("cert.pem", cert) }
}

const publicReader =
  (publicDir: string) =>
  async (path: string): Promise<StaticFile | undefined> => {
    const file = join(publicDir, path)
    const info = await stat(file).catch(() => undefined)
    if (!info?.isFile()) return undefined
    return { size: info.size, mtimeMs: info.mtimeMs, open: () => Bun.file(file).stream() }
  }

/** `.output/public/` as a static host serves it: files, `<path>.html`, `<path>/index.html`, else `404.html` with status 404. */
export function staticPreviewHandler(
  publicDir: string,
  baseURL: string,
  assetsPath: string,
  hosts: HostOptions = { allowedHosts: true },
) {
  const read = publicReader(publicDir)
  return async (request: Request): Promise<Response> => {
    const refused = refuseHost(request, hosts)
    if (refused) return refused
    const found = await servePublic(request, { read, baseURL, assetsPath })
    if (found) return found
    const notFound = Bun.file(join(publicDir, "404.html"))
    if (await notFound.exists())
      return new Response(notFound, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } })
    return new Response("Not Found", { status: 404 })
  }
}

async function waitFor(url: string, child: Bun.Subprocess, attempts = 400): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    if (child.exitCode !== null || child.signalCode !== null) return false
    if (
      await fetch(url, { method: "HEAD", tls: SELF_SIGNED }).then(
        () => true,
        () => false,
      )
    )
      return true
    await Bun.sleep(25)
  }
  return false
}

const CHECK_START_MS = 30_000

/** Requests each path of a running server, prints `<status> <path>`, and returns 1 when any answer is 5xx or missing. */
async function smoke(out: Output, origin: string, paths: string[]): Promise<number> {
  let failure: string | undefined
  for (const path of paths) {
    try {
      const response = await fetch(origin + path, {
        redirect: "manual",
        tls: SELF_SIGNED,
        signal: AbortSignal.timeout(CHECK_START_MS),
      })
      await response.arrayBuffer()
      out.line(`${response.status} ${path}`)
      if (response.status >= 500) failure ??= `${path} answered ${response.status}`
    } catch (error) {
      out.line(`--- ${path}`)
      failure ??= `${path} did not answer: ${error instanceof Error ? error.message : String(error)}`
    }
  }
  if (failure) out.line(`Check failed: ${failure}`)
  return failure ? 1 : 0
}

/** The preset `.output/hamur.json` names, loading a preset of your own again from the path or package it was built from; the config's without one. */
export async function builtPreset(
  info: { preset?: unknown; presetSource?: unknown } | undefined,
  config: Pick<ResolvedConfig, "preset" | "rootDir">,
): Promise<Preset> {
  const loaded =
    typeof info?.presetSource === "string" ? await loadPreset(info.presetSource, config.rootDir) : undefined
  return getPreset(loaded ?? (typeof info?.preset === "string" ? info.preset : config.preset))
}

export interface PreviewOptions {
  rootDir: string
  port?: number
  host?: string
  dotenv?: string
  mode?: string
  /** Serve this folder as the output dir instead of the config's; `--from` passes the folder it extracted into. */
  outputDir?: string
  /** `--check`: a free port, the child's output ignored, and only the presets `--check` can run. */
  check?: boolean
  /** `--config`, `--set` and `--log-level`. */
  config?: ConfigFlags
  /** `--cpu-prof`: the server process runs under `bun --cpu-prof` or `node --cpu-prof` into this folder. */
  cpuProf?: CpuProf
  out: Output
}

/** A running preview: `started` settles once it serves, with what went wrong when its server process did not answer; `exited` with its exit code once it ends. */
export interface PreviewServer {
  url: string
  port: number
  /** `<origin><baseURL>` without the trailing slash, where `--check` requests its paths. */
  origin: string
  paths: string[]
  started: Promise<string | undefined>
  exited: Promise<number>
  close(): Promise<void>
}

const START_ATTEMPTS = 400

function inProcess(
  server: { readonly port: number | undefined; stop(closeActiveConnections?: boolean): Promise<void> },
  origin: (port: number) => string,
  paths: string[],
  hostname: string | undefined,
  secure = false,
): PreviewServer {
  let closed!: () => void
  const exited = new Promise<number>((done) => (closed = () => done(0)))
  let closing: Promise<void> | undefined
  return {
    url: localURL(hostname, server.port!, secure),
    port: server.port!,
    origin: origin(server.port!),
    paths,
    started: Promise.resolve(undefined),
    exited,
    close: () => (closing ??= server.stop(true).finally(closed)),
  }
}

/** `hamur preview`, which `previewHamur` runs in a child process: serves the last build; `unsupported` is what to print for a preset it cannot run locally. */
export async function startPreview(options: PreviewOptions): Promise<PreviewServer | { unsupported: string[] }> {
  const { out, check = false } = options
  const loadOptions = { rootDir: options.rootDir, dev: false, dotenv: options.dotenv, ...options.config }
  const at = (loaded: ResolvedConfig): ResolvedConfig =>
    options.outputDir === undefined ? loaded : { ...loaded, outputDir: options.outputDir }
  let config = at(await loadConfig({ ...loadOptions, mode: options.mode }))
  const info = await Bun.file(join(config.outputDir, "hamur.json"))
    .json()
    .catch(() => undefined)
  const built = typeof info?.mode === "string" ? info.mode : undefined
  if (built !== undefined && options.mode !== undefined && options.mode !== built) {
    throw new CliError(
      "HAMUR_E0089",
      `${config.outputDir} was built with --mode ${built}; run \`hamur preview --mode ${built}\` or rebuild with --mode ${options.mode}`,
    )
  }
  if (built !== undefined && options.mode === undefined && built !== "production")
    config = at(await loadConfig({ ...loadOptions, mode: built }))
  const preset = await builtPreset(info, config)
  if (config.app.cdnURL)
    out.line(
      `[hamur] app.cdnURL is set: pages load their files from ${config.app.cdnURL}; upload ${relative(config.rootDir, builtPublicDir(preset.name, config))}${config.app.buildAssetsDir} there first`,
    )
  const { port } = options
  const hostname = options.host
  const envPort = process.env.PORT ? Number(process.env.PORT) : undefined
  const hosts: HostOptions = { allowedHosts: config.devServer.allowedHosts, host: hostname ?? config.devServer.host }
  const listen = check
    ? { port: port ?? 0, explicit: true, hostname, log: out.line }
    : { port: port ?? envPort ?? 3000, explicit: port !== undefined || envPort !== undefined, hostname, log: out.line }
  const paths = [
    "/",
    ...(Array.isArray(info?.prerendered)
      ? info.prerendered.filter((path: unknown): path is string => typeof path === "string" && path !== "/")
      : []),
  ]
  const run = checksOf(preset.name).previewRun
  let secure = false
  const origin = (at: number) => localURL(hostname, at, secure).slice(0, -1) + config.app.baseURL.replace(/\/+$/, "")
  if (check && !preset.prerender && (run === undefined || run === "executable") && !preset.serveStatic) {
    throw new CliError(
      "HAMUR_E0090",
      `hamur preview --check has no local runner for the "${preset.alias ?? preset.name}" preset; its preview command is: ${preset.preview ?? "(none)"}`,
    )
  }

  if (preset.prerender) {
    const publicDir = builtPublicDir(preset.name, config)
    if (!(await Bun.file(join(publicDir, "index.html")).exists()))
      throw new CliError(
        "HAMUR_E0091",
        `Nothing to preview: ${publicDir} has no index.html. Run \`hamur generate\` first`,
      )
    const fetch = staticPreviewHandler(
      publicDir,
      config.app.baseURL,
      `${config.app.buildAssetsDir.replace(/^\/+|\/+$/g, "")}/`,
      hosts,
    )
    let tls: Bun.TLSOptions | undefined
    if (config.devServer.https) {
      if (config.devServer.https === true) await previewCertificate(config, hostname, out)
      tls = devTls(config.devServer.https, config.rootDir, devCertDir(config.buildDir))
      secure = true
    }
    return inProcess(
      serveOnPort(
        (port) => Bun.serve({ port, hostname, reusePort: false, fetch, error: previewError, ...(tls ? { tls } : {}) }),
        listen,
      ),
      origin,
      paths,
      hostname,
      secure,
    )
  }

  if (run === "default" || run === "namespace") {
    const entry = join(config.outputDir, "server/index.mjs")
    if (!(await Bun.file(entry).exists()))
      throw new CliError("HAMUR_E0092", `Nothing to preview: ${entry} does not exist. Run \`hamur build\` first`)
    const loaded = await import(entry)
    const app = (run === "default" ? loaded.default : loaded) as {
      fetch(request: Request, ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<Response>
    }
    const read = publicReader(join(config.outputDir, "public"))
    const assetsPath = `${config.app.buildAssetsDir.replace(/^\/+|\/+$/g, "")}/`
    const fetch = (request: Request): Promise<Response> =>
      noting(request, async () => {
        const refused = refuseHost(request, hosts)
        if (refused) return refused
        const file = await servePublic(request, { read, baseURL: config.app.baseURL, assetsPath })
        return file ?? app.fetch(request, { waitUntil: (promise) => void promise.catch(() => {}) })
      })
    return inProcess(
      serveOnPort((port) => Bun.serve({ port, hostname, reusePort: false, fetch, error: previewError }), listen),
      origin,
      paths,
      hostname,
    )
  }

  if (!preset.serveStatic)
    return {
      unsupported: [
        `hamur preview does not run the "${preset.name}" preset locally. Preview it with the platform's tool:`,
        `  ${preset.preview ?? "(no local preview)"}`,
      ],
    }

  const compiled = run === "executable"
  const entry = compiled
    ? join(config.outputDir, executableName(config.bunCompile))
    : join(config.outputDir, "server/index.mjs")
  if (!(await Bun.file(entry).exists()))
    throw new CliError("HAMUR_E0092", `Nothing to preview: ${entry} does not exist. Run \`hamur build\` first`)
  const probe = serveOnPort(
    (port) => Bun.serve({ port, hostname, reusePort: false, fetch: () => new Response() }),
    listen,
  )
  const free = probe.port!
  probe.stop(true)
  const runtime = preset.serverTarget === "node" ? "node" : process.execPath
  const tlsTemp = join(config.buildDir, "preview", "tls")
  let tlsEnv: Record<string, string> = {}
  if (config.devServer.https) {
    if (preset.serverTarget === "node") out.line("The node preset serves HTTP; TLS belongs to the proxy in front of it")
    else {
      const files = await previewTlsFiles(config, hostname, out, tlsTemp)
      tlsEnv = { HAMUR_SSL_KEY: files.key, HAMUR_SSL_CERT: files.cert }
      secure = true
    }
  }
  const child = Bun.spawn(
    compiled
      ? [entry]
      : [runtime, ...cpuProfArgs(options.cpuProf, preset.serverTarget === "node" ? "node" : "bun"), entry],
    {
      cwd: config.rootDir,
      env: {
        ...process.env,
        PORT: String(free),
        ...(hostname ? { HOST: hostname } : {}),
        ...tlsEnv,
        [PREVIEW_HOSTS_ENV]: JSON.stringify(hosts),
      },
      stdin: check ? "ignore" : "inherit",
      stdout: check ? "ignore" : out.childStdout,
      stderr: "inherit",
    },
  )
  const attempts = check ? CHECK_START_MS / 25 : START_ATTEMPTS
  const started = waitFor(localURL(hostname, free, secure), child, attempts).then((answered) =>
    answered
      ? undefined
      : child.exitCode !== null || child.signalCode !== null
        ? `the server exited (${child.exitCode ?? child.signalCode}) before it answered`
        : `the server did not answer within ${(attempts * 25) / 1000} s`,
  )
  let closing: Promise<void> | undefined
  return {
    url: localURL(hostname, free, secure),
    port: free,
    origin: origin(free),
    paths,
    started,
    exited: child.exited,
    close: () => (closing ??= (child.kill(), child.exited.then(() => rm(tlsTemp, { recursive: true, force: true })))),
  }
}

const PREVIEW_DIR = "hamur-preview-"

function archiveFailure(file: string, error: unknown): CliError {
  if (!(error instanceof ArchiveError))
    return new CliError(
      "HAMUR_E0093",
      `Cannot read archive "${file}": ${error instanceof Error ? error.message : String(error)}`,
    )
  const { problem, value } = error
  if (problem === "unsafe")
    return new CliError("HAMUR_E0094", `Archive "${file}" has an unsafe path ${JSON.stringify(value)}`)
  if (problem === "link")
    return new CliError("HAMUR_E0095", `Archive "${file}" has a symbolic or hard link ${JSON.stringify(value)}`)
  if (problem === "special")
    return new CliError(
      "HAMUR_E0096",
      `Archive "${file}" has an entry that is not a file or a folder ${JSON.stringify(value)}`,
    )
  if (problem === "unpacked")
    return new CliError("HAMUR_E0097", `Archive "${file}" is larger than ${value} bytes unpacked`)
  if (problem === "files") return new CliError("HAMUR_E0098", `Archive "${file}" has more than ${value} files`)
  return new CliError("HAMUR_E0093", `Cannot read archive "${file}": ${value}`)
}

/** Reads every path of the archive before it writes any, then extracts into a fresh temporary folder and returns it. */
async function extractArchive(file: string): Promise<string> {
  const path = resolve(file)
  const source = Bun.file(path)
  if (!(await source.exists())) throw new CliError("HAMUR_E0099", `Archive not found: ${path}`)
  let files
  try {
    files = await readArchiveFiles(await source.bytes())
  } catch (error) {
    throw archiveFailure(file, error)
  }
  if (!files.has("hamur.json")) throw new CliError("HAMUR_E0100", `Archive "${file}" has no hamur.json at its root`)
  const dir = await mkdtemp(join(tmpdir(), PREVIEW_DIR))
  try {
    for (const [name, { body, mode }] of files) {
      const target = join(dir, name)
      if (!target.startsWith(dir + sep))
        throw new CliError("HAMUR_E0094", `Archive "${file}" has an unsafe path ${JSON.stringify(name)}`)
      await mkdir(dirname(target), { recursive: true })
      await Bun.write(target, body)
      await chmod(target, mode || 0o644)
    }
  } catch (error) {
    await rm(dir, { recursive: true, force: true })
    throw error
  }
  return dir
}

const previewOptions = {
  port: { type: "string" },
  host: { type: "string" },
  dotenv: { type: "string" },
  mode: { type: "string" },
  open: { type: "string" },
  from: { type: "string" },
  debug: { type: "boolean" },
  check: { type: "boolean" },
} as const

export const preview = defineCommand({
  name: "preview",
  summary: "Run the built output",
  usage:
    "hamur preview [root] [--port <n>] [--host <name>] [--dotenv <file>] [--mode <name>] [--open[=<path>]] [--from <archive>] [--debug] [--check]",
  positional: "root",
  loadsConfig: true,
  profiles: true,
  options: previewOptions,
  async run({ root, values, config, out, cpuProf }) {
    process.env.NODE_ENV = "production"
    // One flag also sets the app logger's level in the server this command starts.
    if (config.logLevel !== undefined) process.env.HAMUR_LOG_LEVEL = config.logLevel
    const port = values.port === undefined ? undefined : Number(values.port)
    if (port !== undefined && !(Number.isInteger(port) && port >= 0 && port < 65536))
      throw new CliError("HAMUR_E0101", `Invalid --port: ${values.port}`)
    const open = openPathFlag(values.open)
    const from = values.from
    if (from === undefined) return servePreview(root, values, config, out, port, undefined, open, cpuProf)
    const dir = await extractArchive(from)
    const cleanup = () => {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        return
      }
    }
    const signals = { SIGINT: 2, SIGTERM: 15, SIGHUP: 1 } as const
    const handlers = Object.entries(signals).map(([name, number]) => {
      const handler = () => {
        cleanup()
        process.exit(128 + number)
      }
      process.on(name as keyof typeof signals, handler)
      return [name as keyof typeof signals, handler] as const
    })
    try {
      return await servePreview(root, values, config, out, port, dir, open, cpuProf)
    } finally {
      for (const [name, handler] of handlers) process.off(name, handler)
      await rm(dir, { recursive: true, force: true })
    }
  },
})

async function servePreview(
  root: string,
  values: OptionValues<typeof previewOptions>,
  config: ConfigFlags,
  out: Output,
  port: number | undefined,
  outputDir?: string,
  open?: string,
  cpuProf?: CpuProf,
): Promise<number> {
  const hostname = values.host
  const check = values.check === true
  if (!check) out.stream()
  const server = await startPreview({
    rootDir: root,
    port,
    host: hostname,
    dotenv: values.dotenv,
    mode: values.mode,
    check,
    outputDir,
    config,
    cpuProf,
    out,
  })
  if ("unsupported" in server) {
    for (const line of server.unsupported) out.line(line)
    return 0
  }
  const stop = () => void server.close()
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  try {
    const failure = await server.started
    if (check) {
      if (failure) {
        out.line(`Check failed: ${failure}`)
        return 1
      }
      return await smoke(out, server.origin, server.paths)
    }
    if (failure) out.line(`Preview failed: ${failure}`)
    else {
      announce(out, hostname, server.port, server.url.startsWith("https:"))
      if (open !== undefined) openUrl(server.origin + open)
    }
    return await server.exited
  } finally {
    process.off("SIGINT", stop)
    process.off("SIGTERM", stop)
    await server.close()
  }
}
