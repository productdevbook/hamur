import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, join, resolve } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import type { HamurContext } from "./context.ts"
import { buildLogger } from "../log/index.ts"
import { metafilePath, realPath } from "./paths.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { isFrameworkPackage } from "../shared/packages.ts"

/** What decides which file of a package Bun picks: the target, `conditions`, and `NODE_ENV` through `define`. */
export type PeerBuild = Pick<Bun.BuildConfig, "target" | "conditions" | "define" | "external">

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const PROBE_ENTRY = "__hamur-peer-probe.mjs"
const PROBE_SCRIPT = join(import.meta.dir, "peer-probe.ts")
const probed = new Map<string, Promise<string | undefined>>()

function peerName(specifier: string): string {
  return specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0]!
}

/** The real directory of the package `name` that Node-style lookup finds from `from`. */
export function packageDir(name: string, from: string): string | undefined {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name)
    if (existsSync(join(candidate, "package.json"))) return realPath(candidate)
    if (dirname(dir) === dir) return undefined
  }
}

function installedVersion(name: string, rootDir: string): string | undefined {
  const dir = packageDir(name, rootDir)
  if (!dir) return undefined
  try {
    const { version } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version?: unknown }
    return typeof version === "string" ? version : undefined
  } catch {
    return undefined
  }
}

function peerRanges(name: string, rootDir: string): Record<string, string> {
  const dir = packageDir(name, rootDir)
  if (!dir) return {}
  try {
    const { peerDependencies } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      peerDependencies?: unknown
    }
    if (typeof peerDependencies !== "object" || peerDependencies === null) return {}
    return Object.fromEntries(
      Object.entries(peerDependencies).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    )
  } catch {
    return {}
  }
}

/** The lines for the app's `@hamur/*` packages and `hamur`: a peer range the installed version fails, and a `hamur` peer range without the installed `hamur`. */
export function versionWarnings(rootDir: string): string[] {
  let manifest: { dependencies?: unknown; devDependencies?: unknown } | null
  try {
    manifest = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8"))
  } catch {
    return []
  }
  const sections = [manifest?.dependencies, manifest?.devDependencies]
  const names = [
    ...new Set(
      sections.flatMap((section) => (typeof section === "object" && section !== null ? Object.keys(section) : [])),
    ),
  ]
    .filter((name) => name !== "hamur" && isFrameworkPackage(name))
    .sort()
  const core = installedVersion("hamur", rootDir) ?? pkg.version
  const peers = (name: string, version: string) =>
    Object.entries(peerRanges(name, rootDir)).flatMap(([peer, range]) => {
      const found = peer === "hamur" ? core : installedVersion(peer, rootDir)
      if (found === undefined || range.includes(":") || Bun.semver.satisfies(found, range)) return []
      if (peer === "hamur" && name !== "hamur")
        return [diagnostic("HAMUR_W1184", diagnostic("HAMUR_W1184", { name, version, core, range }))]
      return [diagnostic("HAMUR_W1183", diagnostic("HAMUR_W1183", { name, version, peer, range, found }))]
    })
  return [
    ...peers("hamur", core),
    ...names.flatMap((name) => {
      const version = installedVersion(name, rootDir)
      return version === undefined ? [] : peers(name, version)
    }),
  ]
}

const reported = new Set<string>()

/** The `warn` lines of `versionWarnings`, once per process for each app root, so a restarted build context does not print them again. */
export function reportVersionWarnings(rootDir: string): void {
  const root = resolve(rootDir)
  if (reported.has(root)) return
  reported.add(root)
  const log = buildLogger("hamur")
  for (const line of versionWarnings(root)) log.warn(line)
}

/** The file `specifier` names when a module at the app root imports it, as Bun's bundler picks it for `build`. */
export async function resolvePeer(rootDir: string, specifier: string, build: PeerBuild): Promise<string | undefined> {
  const entry = join(rootDir, PROBE_ENTRY)
  const result = await Bun.build({
    entrypoints: [entry],
    root: rootDir,
    files: { [entry]: `import ${JSON.stringify(specifier)};` },
    target: build.target,
    ...(build.conditions ? { conditions: build.conditions } : {}),
    ...(build.define ? { define: build.define } : {}),
    metafile: true,
    throw: false,
    plugins: [
      {
        name: "hamur-peer-probe",
        setup(probe) {
          // An absolute filter would also match the in-memory entry, which then is not found.
          // Bun names an in-memory importer with `/` and an upper-case drive letter on Windows, so it is not `entry` there.
          probe.onResolve({ filter: /^(?:[^/A-Za-z]|[A-Za-z](?:[^:]|$))/ }, ({ path, importer }) =>
            importer.endsWith(PROBE_ENTRY) ? undefined : { path, external: true },
          )
        },
      },
    ],
  })
  if (!result.success) return undefined
  for (const input of Object.values(result.metafile?.inputs ?? {})) {
    const found = input.imports.find((item) => item.original === specifier && !item.external)
    if (found) return realPath(metafilePath(found.path))
  }
  return undefined
}

async function probe(rootDir: string, specifiers: string[], build: PeerBuild): Promise<Record<string, string | null>> {
  const { target, conditions, define } = build
  // A Bun.build started from inside an onResolve callback never settles (Bun 1.4.4), so another process runs it.
  const child = Bun.spawn(
    [process.execPath, PROBE_SCRIPT, JSON.stringify({ rootDir, specifiers, build: { target, conditions, define } })],
    {
      cwd: rootDir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "ignore",
    },
  )
  const [text, code] = await Promise.all([new Response(child.stdout).text(), child.exited])
  return code === 0 ? JSON.parse(text) : {}
}

function namesCondition(exports: unknown, conditions: ReadonlySet<string>): boolean {
  if (typeof exports !== "object" || exports === null) return false
  return Object.entries(exports).some(([key, value]) => conditions.has(key) || namesCondition(value, conditions))
}

/** The packages directly under `<rootDir>/node_modules` (scoped ones included) whose `exports` name one of `conditions`. */
function conditionPackages(rootDir: string, conditions: readonly string[]): string[] {
  const wanted = new Set(conditions)
  const modules = join(rootDir, "node_modules")
  const read = (name: string): string[] => {
    try {
      const { exports } = JSON.parse(readFileSync(join(modules, name, "package.json"), "utf8")) as { exports?: unknown }
      return namesCondition(exports, wanted) ? [name] : []
    } catch {
      return []
    }
  }
  const entries = (dir: string): string[] => {
    try {
      return readdirSync(dir)
    } catch {
      return []
    }
  }
  return entries(modules).flatMap((entry) =>
    entry.startsWith("@")
      ? entries(join(modules, entry)).flatMap((name) => read(`${entry}/${name}`))
      : entry.startsWith(".")
        ? []
        : read(entry),
  )
}

/**
 * An adapter's peers and their subpaths resolve from the app root, so an adapter linked from another
 * tree whose own `node_modules` holds a second copy of its UI library does not load it. Imports that already reach
 * the app's copy, and peers the app does not have, resolve as Bun resolves them. `build.dedupe` adds its names, which
 * any linked package may import from a copy of its own. In the dev client, whose bundler takes no `conditions`, `hamur-conditions`
 * resolves the packages whose `exports` name a `build.conditions.client` entry through the same probe.
 */
export function peerPlugin(hamur: HamurContext, fallback: PeerBuild, devClient = false): Bun.BunPlugin {
  const { rootDir } = hamur.options
  const { dedupe, conditions } = hamur.options.build
  const appDirs = new Map(
    [...new Set([...hamur.adapter.peers, ...dedupe].map(peerName))].map((name) => [name, packageDir(name, rootDir)]),
  )
  let adapterDir: string
  try {
    adapterDir = dirname(realPath(Bun.resolveSync(hamur.adapter.clientEntry, rootDir)))
  } catch {
    adapterDir = rootDir
  }
  // Bun spells a file under a symlinked root (/var for /private/var on macOS) either way, and a module path in the other spelling is a second module.
  const linkedRoot = realPath(rootDir) !== rootDir
  // Bun's dev bundler loads a module again on each hot update once an onResolve matched its specifier, even one that returned nothing.
  const peers = new Set(hamur.adapter.peers.map(peerName))
  const moved = [...appDirs]
    .filter(([name, dir]) => dir && (!peers.has(name) || packageDir(name, adapterDir) !== dir))
    .map(([name]) => name)
  return {
    name: "hamur-peers",
    setup(build) {
      const withConditions = devClient && conditions.client?.length ? conditionPackages(rootDir, conditions.client) : []
      if (withConditions.length)
        buildLogger("hamur").debug(
          `hamur-conditions: ${withConditions.join(", ")} resolve with ${conditions.client!.join(", ")}`,
        )
      const always = new Set(withConditions)
      const names = [...new Set([...moved, ...withConditions])]
      if (!names.length) return
      const base: PeerBuild = build.config
        ? {
            target: build.config.target,
            conditions: build.config.conditions,
            define: build.config.define,
            external: build.config.external,
          }
        : fallback
      const config: PeerBuild =
        devClient && conditions.client?.length
          ? {
              ...base,
              conditions: [
                ...new Set([...(base.conditions === undefined ? [] : [base.conditions].flat()), ...conditions.client]),
              ],
            }
          : base
      const external = new Set(config.external ?? [])
      const key = JSON.stringify([rootDir, config.target, config.conditions, config.define])
      const manifests = new Map<string, string>()
      let queue: Map<string, (file: string | undefined) => void> | undefined

      async function flush(): Promise<void> {
        const batch = queue!
        queue = undefined
        const files = await probe(rootDir, [...batch.keys()], config).catch(() => ({}) as Record<string, string | null>)
        for (const [specifier, done] of batch) done(files[specifier] ?? undefined)
      }

      function manifestHash(dir: string): string {
        let hash = manifests.get(dir)
        if (hash === undefined) manifests.set(dir, (hash = String(Bun.hash(readFileSync(join(dir, "package.json"))))))
        return hash
      }

      function fromRoot(specifier: string, appDir: string): Promise<string | undefined> {
        const id = `${key}\0${manifestHash(appDir)}\0${specifier}`
        const known = probed.get(id)
        if (known) return known
        if (!queue) {
          queue = new Map()
          setTimeout(flush, 0)
        }
        const { promise, resolve: done } = Promise.withResolvers<string | undefined>()
        queue.set(specifier, done)
        probed.set(id, promise)
        return promise
      }

      build.onResolve({ filter: new RegExp(`^(?:${names.map(escape).join("|")})(?:/|$)`) }, ({ path, importer }) => {
        const name = peerName(path)
        const appDir = appDirs.get(name) ?? (always.has(name) ? packageDir(name, rootDir) : undefined)
        if (!appDir || external.has(path) || external.has(name)) return undefined
        if (
          !linkedRoot &&
          !always.has(name) &&
          packageDir(name, importer && isAbsolute(importer) ? dirname(importer) : rootDir) === appDir
        )
          return undefined
        return fromRoot(path, appDir).then((file) => (file ? { path: file } : undefined))
      })
    },
  }
}
