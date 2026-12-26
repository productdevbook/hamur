import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2204, HAMUR_E2205, HAMUR_E2206 } from "../../../shared/diagnostics/texts/server.ts"
import { keyedLock } from "../../in-flight.ts"
import { namedDriver, type StorageDriver, type StorageEvent, type StorageMeta } from "../index.ts"

export interface OverlayDriverOptions {
  /** Mount configs, topmost first: reads fall through them in order, writes go to the first. */
  layers: Array<{ driver: string; [option: string]: unknown }>
}

/** What the build hands the driver: the factory of every driver a layer can name, built in or added. */
export type LayerFactories = Record<string, (options: Record<string, unknown>, mount?: string) => StorageDriver>

const TOMBSTONE = "$$"
const MARK = new Uint8Array([0])
const WRITE_CONCURRENCY = 16

const tombstone = (key: string) => key + TOMBSTONE
const isTombstone = (key: string) => key.endsWith(TOMBSTONE)

/**
 * Reads fall through the layers in order, writes go to the first. A removal writes `<key>$$` in the first layer, which
 * hides the key in the layers below; Storage refuses item keys ending in `$`, so no item can be named like a tombstone.
 * A value in the first layer wins over its own tombstone, so a write is value first and tombstone removal second, and a
 * removal is tombstone first and value removal second.
 */
export function overlayDriver(
  options: OverlayDriverOptions,
  factories: LayerFactories,
  mount?: string,
  path = "",
): StorageDriver {
  const configs = options?.layers
  const whose = path ? `The overlay storage driver's layer ${path}` : "The overlay storage driver"
  if (!Array.isArray(configs) || !configs.length) throw new DiagnosticError(HAMUR_E2204, { whose })
  const layers: StorageDriver[] = []
  configs.forEach((config, index) => {
    const id = path ? `${path}.${index + 1}` : String(index + 1)
    const at = `The overlay storage driver's layer ${id}`
    if (typeof config !== "object" || config === null || typeof config.driver !== "string" || !config.driver)
      throw new DiagnosticError(HAMUR_E2205, { at })
    const { driver, ...rest } = config
    if (driver !== "overlay" && !Object.hasOwn(factories, driver))
      throw new DiagnosticError(HAMUR_E2206, { at, driver: JSON.stringify(driver) })
    layers.push(
      driver === "overlay" ? overlayDriver(rest as never, factories, mount, id) : factories[driver]!(rest, mount),
    )
  })
  const serial = keyedLock()
  const [first, ...lower] = layers as [StorageDriver, ...StorageDriver[]]
  // `clear` of a `noClear` mount does nothing to its own values.
  const keepsOwn = configs[0]!.noClear === true

  async function fallThrough<T>(
    key: string,
    own: T | undefined,
    read: (layer: StorageDriver) => Promise<T | undefined>,
  ): Promise<T | undefined> {
    if (own !== undefined) return own
    if (await first.hasItem(tombstone(key))) return undefined
    for (const layer of lower) {
      const found = await read(layer)
      if (found !== undefined) return found
    }
    return undefined
  }

  const keysBelow = async (prefix: string): Promise<string[]> =>
    (await Promise.all(lower.map((layer) => layer.getKeys(prefix)))).flat().filter((key) => !isTombstone(key))

  const driver: StorageDriver = {
    async getItem(key) {
      return fallThrough(key, await first.getItem(key), (layer) => layer.getItem(key))
    },
    setItem: (key, value, expires) =>
      serial(key, async () => {
        await first.setItem(key, value, expires)
        if (expires === undefined) await first.removeItem(tombstone(key))
        else await first.setItem(tombstone(key), MARK)
      }),
    async hasItem(key) {
      if (await first.hasItem(key)) return true
      if (await first.hasItem(tombstone(key))) return false
      for (const layer of lower) if (await layer.hasItem(key)) return true
      return false
    },
    removeItem: (key) =>
      serial(key, async () => {
        await first.setItem(tombstone(key), MARK)
        await first.removeItem(key)
      }),
    async getKeys(prefix) {
      const hidden = new Set<string>()
      const keys = new Set<string>()
      const marks = new Set<string>()
      for (const key of await first.getKeys(prefix)) {
        if (isTombstone(key)) marks.add(key)
        else keys.add(key)
      }
      if (prefix && !prefix.endsWith(":") && (await first.hasItem(tombstone(prefix)))) marks.add(tombstone(prefix))
      for (const mark of marks) hidden.add(mark.slice(0, -TOMBSTONE.length))
      for (const key of await keysBelow(prefix)) if (!hidden.has(key)) keys.add(key)
      return [...keys, ...marks].sort()
    },
    // `first.clear` would take the marks with it, so each key is removed as `removeItem` removes it.
    async clear(prefix) {
      const below = new Set(await keysBelow(prefix))
      const own = keepsOwn ? [] : (await first.getKeys(prefix)).filter((key) => !isTombstone(key))
      const keys = [...new Set([...below, ...own])]
      for (let i = 0; i < keys.length; i += WRITE_CONCURRENCY) {
        await Promise.all(
          keys.slice(i, i + WRITE_CONCURRENCY).map((key) =>
            serial(key, async () => {
              if (below.has(key)) await first.setItem(tombstone(key), MARK)
              if (!keepsOwn) await first.removeItem(key)
            }),
          ),
        )
      }
    },
    async dispose() {
      const results = await Promise.allSettled(layers.map(async (layer) => layer.dispose?.()))
      const failed = results.find((result) => result.status === "rejected")
      if (failed) throw (failed as PromiseRejectedResult).reason
    },
  }
  if (layers.some((layer) => layer.watch)) {
    driver.watch = (callback) => {
      const stops: Array<() => void> = []
      let queue: Promise<void> = Promise.resolve()
      const report = (layer: StorageDriver, key: string) => {
        queue = queue
          .then(async () => {
            const item = key.replace(/\$+$/, "")
            if (!item) return
            if (layer !== first && ((await first.hasItem(item)) || (await first.hasItem(tombstone(item))))) return
            const found = await driver.hasItem(item)
            if (found || item === key) callback(found ? "update" : "remove", item)
          })
          .catch(() => {})
      }
      try {
        for (const layer of layers)
          if (layer.watch) stops.push(layer.watch((_event: StorageEvent, key) => report(layer, key)))
      } catch (error) {
        for (const stop of stops) stop()
        throw error
      }
      return () => {
        for (const stop of stops) stop()
      }
    }
  }
  if (layers.every((layer) => layer.getMeta)) {
    driver.getMeta = async (key): Promise<StorageMeta | undefined> =>
      fallThrough(key, await first.getMeta!(key), (layer) => layer.getMeta!(key))
  }
  return namedDriver("overlay", driver)
}

export default overlayDriver
