import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2238 } from "../../shared/diagnostics/server/HAMUR_E2238.ts"
import { HAMUR_E2239 } from "../../shared/diagnostics/server/HAMUR_E2239.ts"
import { HAMUR_E2240 } from "../../shared/diagnostics/server/HAMUR_E2240.ts"
import { HAMUR_E2241 } from "../../shared/diagnostics/server/HAMUR_E2241.ts"
import { normalizeKey } from "./keys.ts"
import { clearBelow, onClearBelow } from "./index.ts"
import type { NormalBase, Under, Storage, StorageSchema } from "./index.ts"

/** A view of `storage` whose keys are relative to `base:`; `getKeys` strips it and `clear` clears only below it. */
export function prefixStorage<S extends StorageSchema, P extends string, B extends string>(
  storage: Storage<S, P>,
  base: B,
): string extends B ? Storage : Storage<S, `${Under<P>}${NormalBase<B>}:`>
export function prefixStorage<S extends StorageSchema>(storage: Storage, base: string): Storage<S, "">
export function prefixStorage(storage: Storage, base: string): Storage {
  const prefix = normalizeKey(base, true)
  if (!prefix) throw new DiagnosticError(HAMUR_E2240, { prefix: JSON.stringify(base) })
  if (prefix.endsWith("$")) throw new DiagnosticError(HAMUR_E2241, { prefix: JSON.stringify(base) })
  const head = `${prefix}:`
  const full = (key: string) => {
    const relative = normalizeKey(key)
    if (relative.endsWith("$")) throw new DiagnosticError(HAMUR_E2238, { key: JSON.stringify(key) })
    return head + relative
  }
  const below = (key: string) => (key.startsWith(head) ? [key.slice(head.length)] : [])

  const clearIn = async (key: string) => {
    const done = clearBelow(storage, key)
    if (done) return done
    const keys = await storage.getKeys(key)
    await Promise.all(keys.filter((own) => own.startsWith(`${key}:`)).map((own) => storage.removeItem(own)))
  }

  const view: Storage = {
    getItem: async (key: string) => storage.getItem(full(key)),
    setItem: async (key: string, value: unknown, options) => storage.setItem(full(key), value, options),
    hasItem: async (key) => storage.hasItem(full(key)),
    removeItem: async (key) => storage.removeItem(full(key)),
    async getKeys(sub = "", options) {
      const keys = await storage.getKeys(sub === "" ? prefix : head + normalizeKey(sub, true), options)
      return keys.flatMap(below)
    },
    async clear(sub = "") {
      const rest = normalizeKey(sub, true)
      if (rest.endsWith("$")) throw new DiagnosticError(HAMUR_E2239, { prefix: JSON.stringify(sub) })
      if (rest) return storage.clear(head + rest)
      await clearIn(prefix)
    },
    getItems: async (keys: string[]) => {
      const found = await storage.getItems(keys.map(full))
      return found.map((item, i) => ({ key: keys[i]!, value: item.value }))
    },
    setItems: async (items) => storage.setItems(items.map((item) => ({ ...item, key: full(item.key) }))),
    getItemRaw: async (key) => storage.getItemRaw(full(key)),
    setItemRaw: async (key, value, options) => storage.setItemRaw(full(key), value, options),
    getMeta: async (key) => storage.getMeta(full(key)),
    setMeta: async (key, meta) => storage.setMeta(full(key), meta),
    removeMeta: async (key) => storage.removeMeta(full(key)),
    increment: async (key, by, options) => storage.increment(full(key), by, options),
    watch: (callback) =>
      storage.watch((event, key) => {
        if (key.startsWith(head)) callback(event, key.slice(head.length))
      }),
  }
  onClearBelow(view, (key) => clearIn(head + normalizeKey(key)))
  return view
}
