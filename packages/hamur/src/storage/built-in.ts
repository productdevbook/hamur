import { isAbsolute, join, relative, resolve, sep } from "node:path"
import type { StorageMount } from "../config/types.ts"
import { isPlainObject } from "../shared/merge.ts"

/** The folder of the built-in driver files; a mount's `driver` is `<DRIVERS>/<name>.ts`. */
export const DRIVERS = join(import.meta.dir, "../server/storage/drivers")

/** Each built-in driver's name and the `hamur/storage` function that mounts it. */
export const DRIVER_FUNCTIONS: Record<string, string> = {
  memory: "memory",
  fs: "fs",
  redis: "redis",
  s3: "s3",
  sqlite: "sqlite",
  "cloudflare-kv": "cloudflareKV",
  "cloudflare-r2": "cloudflareR2",
  "cloudflare-cache": "cloudflareCache",
  "netlify-blobs": "netlifyBlobs",
  "vercel-blob": "vercelBlob",
  "vercel-runtime-cache": "vercelRuntimeCache",
  "azure-blob": "azureBlob",
  planetscale: "planetscale",
  overlay: "overlay",
  null: "nullDriver",
  github: "github",
  http: "http",
}

/** The driver file of this copy of Hamur, which the build bundles whichever copy's `hamur/storage` made the mount. */
export const driverFile = (name: string): string => join(DRIVERS, `${name}.ts`)

/** The built-in name a `hamur/storage` function set on the mount, or `undefined` for a driver from a path or a package. */
export function builtInName(mount: Pick<StorageMount, "builtIn">): string | undefined {
  const name = mount.builtIn
  return typeof name === "string" && Object.hasOwn(DRIVER_FUNCTIONS, name) ? name : undefined
}

/** What messages and the server bundle call a mount's driver: its built-in name, a path from the app root (`./server/drivers/mine.ts`), or the package specifier. */
export function driverLabel(mount: Pick<StorageMount, "driver" | "builtIn">, rootDir: string): string {
  const name = builtInName(mount)
  if (name !== undefined) return name
  const { driver } = mount
  if (!isAbsolute(driver)) return driver
  const path = relative(rootDir, driver).split(sep).join("/")
  return path.startsWith("../") ? path : `./${path}`
}

/** A value `hamur/storage` made: `{ driver, options, presets }` with a non-empty `driver`, a list of preset names and, for a built-in driver, `builtIn`. */
export function isStorageMount(value: unknown): value is StorageMount {
  return (
    isPlainObject(value) &&
    typeof value.driver === "string" &&
    value.driver !== "" &&
    Object.hasOwn(value, "options") &&
    Array.isArray(value.presets) &&
    value.presets.every((preset) => typeof preset === "string") &&
    (value.builtIn === undefined || typeof value.builtIn === "string")
  )
}

/** The layers of an `overlay` mount, as written; empty for any other mount. */
export function mountLayers(mount: StorageMount): unknown[] {
  if (builtInName(mount) !== "overlay" || !isPlainObject(mount.options)) return []
  const layers = mount.options.layers
  return Array.isArray(layers) ? layers : []
}

const isRelative = (driver: string) => driver.startsWith("./") || driver.startsWith("../")

/** A mount whose `driver` is relative, its overlay layers included, with the path resolved from `dir`, the folder of the config that wrote it. */
function resolvedMount(mount: unknown, dir: string): unknown {
  if (!isStorageMount(mount)) return mount
  const driver = isRelative(mount.driver) ? resolve(dir, mount.driver) : mount.driver
  const layers = mountLayers(mount)
  if (!layers.length && driver === mount.driver) return mount
  const options = layers.length
    ? { ...(mount.options as Record<string, unknown>), layers: layers.map((layer) => resolvedMount(layer, dir)) }
    : mount.options
  return { ...mount, driver, options }
}

/** The config with the relative drivers of its `storage` and `devStorage` mounts, in its env blocks too, resolved from `dir`. */
export function withDriverPaths<T>(config: T, dir: string): T {
  if (!isPlainObject(config)) return config
  const out: Record<string, unknown> = { ...config }
  for (const key of ["storage", "devStorage"]) {
    const mounts = out[key]
    if (isPlainObject(mounts))
      out[key] = Object.fromEntries(Object.entries(mounts).map(([name, mount]) => [name, resolvedMount(mount, dir)]))
  }
  for (const key of ["$development", "$production", "$test"])
    if (isPlainObject(out[key])) out[key] = withDriverPaths(out[key], dir)
  if (isPlainObject(out.$env))
    out.$env = Object.fromEntries(Object.entries(out.$env).map(([name, block]) => [name, withDriverPaths(block, dir)]))
  return out as T
}
