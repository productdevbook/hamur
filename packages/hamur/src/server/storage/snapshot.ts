import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2261 } from "../../shared/diagnostics/server/HAMUR_E2261.ts"
import { normalizeKey } from "./keys.ts"
import type { Storage } from "./index.ts"

async function valuesOf(storage: Storage, keys: string[]): Promise<Array<unknown>> {
  try {
    return (await storage.getItems(keys)).map((item) => item.value)
  } catch {
    return Promise.all(
      keys.map((key) => storage.getItem(key).catch(async () => (await storage.getItemRaw(key))?.slice().buffer)),
    )
  }
}

/** Every item below `prefix` as `{ key: value }`, keys relative to the prefix; a value the serializer cannot read is an `ArrayBuffer` of its bytes, and a `Uint8Array` is a value that was serialized. */
export async function snapshot(storage: Storage, prefix = ""): Promise<Record<string, unknown>> {
  const base = normalizeKey(prefix, true)
  const head = base && `${base}:`
  const keys = (await storage.getKeys(base)).filter((key) => key.startsWith(head) && key.length > head.length)
  const values = await valuesOf(storage, keys)
  return Object.fromEntries(
    keys.flatMap((key, i) => (values[i] === undefined ? [] : [[key.slice(head.length), values[i]]])),
  )
}

/** Writes `data` below `prefix`, in one `setItems` for values and `setItemRaw` for an `ArrayBuffer`; items already in the storage stay. */
export async function restoreSnapshot(storage: Storage, data: Record<string, unknown>, prefix = ""): Promise<void> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new DiagnosticError(HAMUR_E2261, {})
  const base = normalizeKey(prefix, true)
  const head = base && `${base}:`
  const items: Array<{ key: string; value: unknown }> = []
  const raw: Array<[string, Uint8Array]> = []
  for (const [key, value] of Object.entries(data)) {
    if (value instanceof ArrayBuffer) raw.push([head + key, new Uint8Array(value)])
    else items.push({ key: head + key, value })
  }
  if (items.length) await storage.setItems(items)
  for (const [key, value] of raw) await storage.setItemRaw(key, value)
}
