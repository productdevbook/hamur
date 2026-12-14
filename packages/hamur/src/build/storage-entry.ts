import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { join, isAbsolute, dirname, relative, sep } from "node:path"
import { mkdirSync, writeFileSync, existsSync } from "node:fs"
import type { HamurContext } from "./context.ts"
import { runtimeName, getPreset } from "../presets/index.ts"
import type { StorageMount } from "../config/types.ts"
import { driverLabel, builtInName, driverFile, mountLayers, isStorageMount } from "../storage/built-in.ts"
import { isPlainObject } from "../shared/merge.ts"
import { readsEnv } from "../server/storage/secrets.ts"
import { declaresKvNamespace } from "../presets/cloudflare-output.ts"
import { TASK } from "./module-parts.ts"

const q = JSON.stringify

const STORAGE = join(import.meta.dir, "../server/storage")

/** On Bun a Workers binding a mount reads fails at its first use with what it names and, in a task, where the task runs instead. */
function outsideWorkerArgument(name: string, driver: string, options: Record<string, unknown>): string {
  if (driver === "cloudflare-cache")
    return `, () => outsideWorker(${q(`storage ${q(name)} uses the cloudflare-cache driver`)})`
  if (driver !== "cloudflare-kv" && driver !== "cloudflare-r2") return ""
  return `, () => outsideWorker(${q(`storage ${q(name)} uses the ${driver} binding ${q(options.binding)}`)})`
}

/**
 * A package driver is imported through a file in `buildDir` that re-exports it, so `Bun.build` resolves the package with the
 * preset's target and conditions; a virtual module has no directory to resolve a bare specifier from.
 */
function packageDriverFile(buildDir: string, specifier: string): string {
  const dir = join(buildDir, "storage-drivers")
  const file = join(dir, `${Bun.hash(specifier).toString(36)}.mjs`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, `import * as driver from ${q(specifier)};\nexport default driver.default;\n`)
  return file
}

/** The file a driver that is not built in is bundled from: its absolute path, or a package resolved from the app root. */
function driverSourceFile(hamur: HamurContext, mount: string, label: string, driver: string): string {
  try {
    const resolved = Bun.resolveSync(driver, hamur.options.rootDir)
    return isAbsolute(driver) ? resolved : packageDriverFile(hamur.options.buildDir, driver)
  } catch {
    throw new DiagnosticError("HAMUR_E1390", diagnostic("HAMUR_E1390", { label: q(label), mount: q(mount) }))
  }
}

const FS_DATA_PRESETS = ["bun", "node", "static"]

const fsData = (preset: string) => FS_DATA_PRESETS.includes(preset) || runtimeName(preset) === "static"

/** A mount as the server entry writes it: `driver` is the label the bundle knows the driver by (never a path of the build machine), beside the options, and an overlay's layers alike. */
type EntryMount = { driver: string; [option: string]: unknown }

/** A driver the bundle imports: this copy's file of a built-in driver, else the mount's path or package. */
type DriverSource = { specifier: string; builtIn: boolean }

function entryMount(mount: StorageMount, rootDir: string, specifiers: Map<string, DriverSource>): EntryMount {
  const label = driverLabel(mount, rootDir)
  const name = builtInName(mount)
  const source =
    name === undefined ? { specifier: mount.driver, builtIn: false } : { specifier: driverFile(name), builtIn: true }
  const known = specifiers.get(label)
  if (known && known.builtIn !== source.builtIn)
    throw new DiagnosticError("HAMUR_E1391", diagnostic("HAMUR_E1391", { label: q(label) }))
  specifiers.set(label, source)
  const options = isPlainObject(mount.options) ? mount.options : {}
  const layers = mountLayers(mount).map((layer) =>
    isStorageMount(layer) ? entryMount(layer, rootDir, specifiers) : layer,
  )
  return { ...options, ...(layers.length ? { layers } : {}), driver: label }
}

/** A mount's driver and, for `overlay`, the drivers of its layers at any depth. */
function driversOf(mount: EntryMount): string[] {
  const layers = mount.driver === "overlay" && Array.isArray(mount.layers) ? mount.layers : []
  return [
    mount.driver,
    ...layers.flatMap((layer: unknown) =>
      isPlainObject(layer) && typeof layer.driver === "string" ? driversOf(layer as EntryMount) : [],
    ),
  ]
}

/** `outsideWorker` for the server bundles that run on Bun whatever the preset (`hamur dev`, `hamur task run`). */
/** With `edge`, the lines hold no top-level `await`, which Vercel refuses when it bundles an Edge Function to CJS. */
export function storageEntry(
  hamur: HamurContext,
  { outsideWorker = false, edge = false }: { outsideWorker?: boolean; edge?: boolean } = {},
): string[] {
  const { dev, preset, rootDir, outputDir } = hamur.options
  const specifiers = new Map<string, DriverSource>()
  const entries = (mounts: Record<string, StorageMount>): Record<string, EntryMount> =>
    Object.fromEntries(Object.entries(mounts).map(([name, mount]) => [name, entryMount(mount, rootDir, specifiers)]))
  const devStorage = entries(hamur.options.devStorage)
  const configured = dev ? { ...entries(hamur.options.storage), ...devStorage } : entries(hamur.options.storage)
  const mounts = Object.entries(configured)
  const overridden = dev ? [] : Object.entries(devStorage)
  const assets = [`import "#hamur/server-assets";`]
  const all = [...mounts, ...overridden]
  const loadedAtPrerender = overridden.length > 0 && getPreset(preset).serverTarget === "browser"
  const imported = loadedAtPrerender ? mounts : all
  const drivers = [...new Set(imported.flatMap(([, mount]) => driversOf(mount)))]
  const devDrivers = [...new Set(overridden.flatMap(([, mount]) => driversOf(mount)))]
  const fromApp = (driver: string) => !specifiers.get(driver)!.builtIn
  const files = new Map<string, string>()
  for (const [name, mount] of all) {
    for (const driver of driversOf(mount)) {
      if (files.has(driver)) continue
      const { specifier, builtIn } = specifiers.get(driver)!
      files.set(driver, builtIn ? specifier : driverSourceFile(hamur, name, driver, specifier))
    }
  }
  const argument = (name: string, driver: string, options: Record<string, unknown>, factories: string) =>
    driver === "overlay"
      ? `, ${factories}, ${q(name)}`
      : fromApp(driver) || driver === "fs"
        ? `, ${q(name)}`
        : outsideWorker
          ? outsideWorkerArgument(name, driver, options)
          : ""
  const layerFactory = (driver: string, variable: string, factories: string) => {
    let call = `${variable}(o)`
    if (driver === "overlay") call = `${variable}(o, ${factories}, m)`
    else if (driver === "fs" || fromApp(driver)) call = `${variable}(o, m)`
    else if (outsideWorker && (driver === "cloudflare-kv" || driver === "cloudflare-r2")) {
      call = `${variable}(o, () => outsideWorker("storage " + JSON.stringify(m) + ${q(` uses the ${driver} binding `)} + JSON.stringify(o.binding)))`
    } else if (outsideWorker && driver === "cloudflare-cache")
      call = `${variable}(o, () => outsideWorker("storage " + JSON.stringify(m) + ${q(" uses the cloudflare-cache driver")}))`
    if (!fromApp(driver)) return `(o, m) => ${call}`
    const message = q(`: the driver ${q(driver)} has no default export that is a factory (options) => StorageDriver`)
    return `(o, m) => { if (typeof ${variable} !== "function") throw new TypeError("Storage mount " + JSON.stringify(m) + ${message}); return ${call}; }`
  }
  const factoryTable = (constant: string, list: string[], variableOf: (driver: string) => string) =>
    `const ${constant} = { ${list.map((driver) => `${q(driver)}: ${layerFactory(driver, variableOf(driver), constant)}`).join(", ")} };`
  const mountLines = (
    list: [string, EntryMount][],
    factoryOf = (driver: string) => `storageDriver${drivers.indexOf(driver)}`,
    factories = "storageFactories",
  ) =>
    list.flatMap(([name, { driver, ...options }]) => {
      const factory = factoryOf(driver)
      const mount = readsEnv(options)
        ? `mountConfigured(${q(name)}, ${q(options)}, (o) => ${factory}(o${argument(name, driver, options, factories)}));`
        : `mountStorage(${q(name)}, ${factory}(${q(options)}${argument(name, driver, options, factories)}));`
      if (!fromApp(driver)) return [mount]
      const message = `Storage mount ${q(name)}: the driver ${q(driver)} has no default export that is a factory (options) => StorageDriver`
      return [`if (typeof ${factory} !== "function") throw new TypeError(${q(message)});`, mount]
    })
  const overlays = (list: [string, EntryMount][]) => list.some(([, mount]) => mount.driver === "overlay")
  const replaced = new Set(overridden.map(([name]) => name))
  const prerenderMounts = loadedAtPrerender
    ? [
        `const loadDriver = (file) => import(file);`,
        ...devDrivers.map(
          (driver, index) => `const devStorageDriver${index} = (await loadDriver(${q(files.get(driver)!)})).default;`,
        ),
        ...(overlays(overridden)
          ? [
              factoryTable(
                "devStorageFactories",
                devDrivers,
                (driver) => `devStorageDriver${devDrivers.indexOf(driver)}`,
              ),
            ]
          : []),
        ...mountLines(overridden, (driver) => `devStorageDriver${devDrivers.indexOf(driver)}`, "devStorageFactories"),
      ]
    : mountLines(overridden)
  const lines = [
    ...(overlays(imported)
      ? [factoryTable("storageFactories", drivers, (driver) => `storageDriver${drivers.indexOf(driver)}`)]
      : []),
    ...mountLines(mounts.filter(([name]) => !replaced.has(name))),
    ...(overridden.length
      ? [
          `if (import.meta.prerender) {`,
          ...prerenderMounts,
          `} else {`,
          ...mountLines(mounts.filter(([name]) => replaced.has(name))),
          `}`,
        ]
      : []),
  ]
  const imports = drivers.map((driver, index) => {
    const file = q(files.get(driver)!)
    if (!fromApp(driver) || !isAbsolute(specifiers.get(driver)!.specifier))
      return `import storageDriver${index} from ${file};`
    return `import * as storageDriverModule${index} from ${file};\nconst storageDriver${index} = storageDriverModule${index}.default;`
  })
  const base = join(rootDir, ".data", "kv")
  const fromEntry = urlFrom(join(outputDir, "server"), base)
  const dataBase = dev ? q(base) : `dataFileURLToPath(new URL(${q(fromEntry)}, import.meta.url))`
  const data = Object.hasOwn(configured, "data")
    ? []
    : dev || fsData(preset)
      ? [
          `import dataStorageDriver from ${q(join(STORAGE, "drivers", "fs.ts"))};`,
          ...(dev ? [] : [`import { fileURLToPath as dataFileURLToPath } from "node:url";`]),
          `defaultStorage("data", () => dataStorageDriver({ base: ${dataBase} }));`,
        ]
      : [`defaultStorage("data", () => inMemoryDefault("data", ${q(preset)}));`]
  const session = Object.hasOwn(configured, "session") ? [] : sessionStorageDefault(hamur, edge)
  return [
    ...assets,
    `import { defaultStorage, inMemoryDefault, mountConfigured, mountStorage, noDefaultStorage } from ${q(join(STORAGE, "index.ts"))};`,
    ...imports,
    ...(lines.some((line) => line.includes("outsideWorker(")) ? [`import { outsideWorker } from ${q(TASK)};`] : []),
    ...lines,
    ...data,
    ...session,
  ]
}

const HAMUR_DIR = join(import.meta.dir, "../..")

/** `file` of this package from `from` as a relative URL reference, through the `node_modules/hamur` the app resolves when there is one, so it names no directory of the machine. */
function installedPath(rootDir: string, from: string, file: string): string {
  let reached = file
  for (let dir = rootDir; ; dir = dirname(dir)) {
    const installed = join(dir, "node_modules", "hamur")
    if (existsSync(join(installed, "package.json"))) {
      reached = join(installed, relative(HAMUR_DIR, file))
      break
    }
    if (dirname(dir) === dir) break
  }
  return urlFrom(from, reached)
}

/** `file` from the directory `from` as a relative URL reference, each name percent-encoded so `#`, `?` and `%` stay in the path. */
function urlFrom(from: string, file: string): string {
  return relative(from, file)
    .split(sep)
    .map((segment) => (segment === ".." ? segment : encodeURIComponent(segment)))
    .join("/")
}

/** How often, at most, the `fs` session store removes expired files. */
const SESSION_SWEEP_MS = 600_000

/** The driver of the `session` mount's default on the build's preset, or `undefined` where the preset has none. */
export function sessionDefaultDriver(hamur: HamurContext): "fs" | "cloudflare-kv" | undefined {
  const { dev, preset } = hamur.options
  if (dev || fsData(preset)) return "fs"
  return runtimeName(preset) === "cloudflare" && declaresKvNamespace(hamur, "SESSION") ? "cloudflare-kv" : undefined
}

/** The session store's default when the config has no `storage.session`: `fs` at `.data/sessions` under `hamur dev`, on bun, node and static and in every prerender; `cloudflare-kv` binding `SESSION` on cloudflare when the app's wrangler config declares it; none elsewhere. */
function sessionStorageDefault(hamur: HamurContext, edge = false): string[] {
  const { dev, preset, rootDir, outputDir } = hamur.options
  const fsFile = q(join(STORAGE, "drivers", "fs.ts"))
  const base = join(rootDir, ".data", "sessions")
  const driver = sessionDefaultDriver(hamur)
  if (dev)
    return [
      `import sessionStorageDriver from ${fsFile};`,
      `defaultStorage("session", () => sessionStorageDriver({ base: ${q(base)} }, "session", { private: true, sweepEveryMs: ${SESSION_SWEEP_MS} }));`,
    ]
  const fromEntry = urlFrom(join(outputDir, "server"), base)
  if (driver === "fs") {
    return [
      `import sessionStorageDriver from ${fsFile};`,
      `import { fileURLToPath as sessionFileURLToPath } from "node:url";`,
      `defaultStorage("session", () => sessionStorageDriver({ base: sessionFileURLToPath(new URL(${q(fromEntry)}, import.meta.url)) }, "session", { private: true, sweepEveryMs: ${SESSION_SWEEP_MS} }));`,
    ]
  }
  const served =
    driver === "cloudflare-kv"
      ? [
          `import sessionStorageDriver from ${q(join(STORAGE, "drivers", "cloudflare-kv.ts"))};`,
          `const sessionStorageDefault = () => defaultStorage("session", () => sessionStorageDriver({ binding: "SESSION" }));`,
        ]
      : [
          `const sessionStorageDefault = () => noDefaultStorage("session", ${q(
            runtimeName(preset) === "cloudflare"
              ? 'add a kv_namespaces entry with binding "SESSION" to the wrangler config, or set storage.session'
              : `set storage.session (the ${preset} preset has no default)`,
          )});`,
        ]
  if (edge)
    return [
      ...served,
      `if (import.meta.prerender) defaultStorage("session", () => inMemoryDefault("session", ${q(preset)})); else sessionStorageDefault();`,
    ]
  return [
    ...served,
    `if (import.meta.prerender) {`,
    `  const loadAtPrerender = (file) => import(file);`,
    `  const sessionFsDriver = (await loadAtPrerender(new URL(${q(installedPath(rootDir, join(outputDir, "server"), join(STORAGE, "drivers", "fs.ts")))}, import.meta.url).href)).default;`,
    // A worker bundle carries this branch too, so it names no node: module; the prerender reads it on the build machine.
    `  const sessionBase = decodeURIComponent(new URL(${q(fromEntry)}, import.meta.url).pathname).replace(/^\\/(?=[A-Za-z]:)/, "");`,
    `  defaultStorage("session", () => sessionFsDriver({ base: sessionBase }, "session", { private: true, sweepEveryMs: ${SESSION_SWEEP_MS} }));`,
    `} else sessionStorageDefault();`,
  ]
}
