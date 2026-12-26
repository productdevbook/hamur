import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2435, HAMUR_E2436, HAMUR_E2437 } from "../shared/diagnostics/texts/server.ts"
import { serverPreset } from "./config.ts"
import {
  mountLease,
  storageMountDriver,
  unmountedHint,
  useStorage,
  type Storage,
  type StorageLease,
} from "./storage/index.ts"

const DEFAULT_TTL = 60
const ONE_PROCESS_PRESETS = ["bun", "node"]
const isDev = (import.meta as { dev?: boolean }).dev === true

const checked = new WeakMap<Storage, StorageLease>()

/** The lease of mount `name`; throws for a mount that cannot hold a lock. */
async function leaseOf(name: string): Promise<StorageLease> {
  const refused = (state: string) =>
    new DiagnosticError(HAMUR_E2437, { storage: `storage ${JSON.stringify(name)}`, state })
  const mount = await storageMountDriver(name)
  if (!mount) throw refused("is not mounted")
  if (mount.encrypt) throw refused("has encrypt, whose increment is not atomic")
  if (mount.evicts) throw refused(`uses ${mount.driver} with max or maxBytes, which can drop a lock before its ttl`)
  const lease = await mountLease(name)
  const preset = serverPreset()
  if (lease && (lease.shared || isDev || preset === undefined || ONE_PROCESS_PRESETS.includes(preset))) return lease
  throw refused(`uses ${mount.driver}${preset === undefined ? "" : ` on the ${preset} preset`}`)
}

/** A whole number above 1: during a deploy an older instance still takes the lock by adding 1, which has to read as held. */
function newHolder(): string {
  const [high, low] = crypto.getRandomValues(new Uint32Array(2))
  return String((high! % 2 ** 20) * 2 ** 32 + low! + 2)
}

export async function withLock<R>(
  key: string,
  fn: () => Promise<R>,
  options: { ttl?: number; storage?: string } = {},
): Promise<{ ran: true; value: R } | { ran: false }> {
  if (typeof key !== "string" || key === "") throw new DiagnosticError(HAMUR_E2435, {})
  const ttl = options.ttl ?? DEFAULT_TTL
  if (!Number.isSafeInteger(ttl) || ttl < 1) throw new DiagnosticError(HAMUR_E2436, {})
  const name = options.storage ?? "data"
  const mounted = unmountedHint(name) === undefined ? useStorage(name) : undefined
  let lease = mounted && checked.get(mounted)
  if (!lease) {
    lease = await leaseOf(name)
    if (mounted) checked.set(mounted, lease)
  }

  const lockKey = `lock:${key}`
  const holder = newHolder()
  const leaseEnd = Date.now() + ttl * 1000
  if (!(await lease.acquire(lockKey, holder, leaseEnd))) return { ran: false }
  // The answer can arrive after the lease, when another caller may hold the key.
  if (Date.now() >= leaseEnd) return { ran: false }
  const release = async () => {
    if (Date.now() < leaseEnd) await lease.release(lockKey, holder)
  }
  let value: R
  try {
    value = await fn()
  } catch (error) {
    await release().catch(() => {})
    throw error
  }
  await release()
  return { ran: true, value }
}
