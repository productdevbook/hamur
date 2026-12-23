/** A function has one key. A handler's variants share the prefix before the final
 * variant hash. The same expiration reaches that key on every local memory mount. */
function group(key: string): string {
  return key.startsWith("handlers:") ? key.slice(0, key.lastIndexOf(":")) : key
}

const cacheId = (target: string) => target.slice(0, target.lastIndexOf(":"))

type Stamp = { expired: number; users: number }
type Keys = Map<string, Stamp>
type RecordRef = { id: string; ref: WeakRef<Keys> }

const byId = new Map<string, Set<RecordRef>>()
function remove(record: RecordRef): void {
  const mounts = byId.get(record.id)
  if (mounts?.delete(record) && !mounts.size) byId.delete(record.id)
}

const collected = typeof FinalizationRegistry === "function" ? new FinalizationRegistry(remove) : undefined

/** One record per cache id on this memory driver. Only the driver holds its keys
 * strongly. A replaced driver can disappear without a clear or a final read. */
export class MemoryCacheIndex {
  private caches = new Map<string, { keys: Keys; record: RecordRef }>()

  add(key: string): void {
    if (!collected || (!key.startsWith("functions:") && !key.startsWith("handlers:"))) return
    const target = group(key)
    const id = cacheId(target)
    let cache = this.caches.get(id)
    if (!cache) {
      const keys: Keys = new Map()
      const record = { id, ref: new WeakRef(keys) }
      let mounts = byId.get(id)
      if (!mounts) byId.set(id, (mounts = new Set()))
      mounts.add(record)
      collected.register(keys, record, record)
      this.caches.set(id, (cache = { keys, record }))
    }
    const stamp = cache.keys.get(target)
    if (stamp) stamp.users++
    // A cold write can be sealing its bytes when an expiration reaches the pending
    // key. Carry that generation into storage before the pending record goes away.
    else cache.keys.set(target, { expired: expiration(target), users: 1 })
  }

  drop(key: string): void {
    if (!this.caches.size) return
    const target = group(key)
    const id = cacheId(target)
    const cache = this.caches.get(id)
    if (!cache) return
    const stamp = cache.keys.get(target)
    if (stamp && --stamp.users === 0) cache.keys.delete(target)
    if (cache.keys.size) return
    this.caches.delete(id)
    collected?.unregister(cache.record)
    remove(cache.record)
  }
}

let gap = 0
export let memoryGeneration = 0

/** Closing the subscriber does not undo individual expirations already received. */
export function clearSubscriptionGap(): void {
  gap = 0
}

export function expireMemoryCaches(): void {
  gap = ++memoryGeneration
}

/** Touch just the named key, never every variant or an unrelated cache. */
export function expireMemoryKey(id: string, key: string): void {
  const mounts = byId.get(id)
  if (!mounts) return
  let version = 0
  for (const mount of mounts) {
    const stamp = mount.ref.deref()?.get(key)
    if (!stamp) continue
    version ||= ++memoryGeneration
    stamp.expired = version
  }
}

function expiration(target: string): number {
  if (!memoryGeneration) return 0
  let latest = 0
  for (const mount of byId.get(cacheId(target)) ?? []) {
    const stamp = mount.ref.deref()?.get(target)
    if (stamp && stamp.expired > latest) latest = stamp.expired
  }
  return latest
}

export function expiredSince(key: string, version: number): boolean {
  return gap > version || expiration(group(key)) > version
}
