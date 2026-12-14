import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2435 } from "../shared/diagnostics/server/HAMUR_E2435.ts"
import { HAMUR_E2436 } from "../shared/diagnostics/server/HAMUR_E2436.ts"
import { HAMUR_E2437 } from "../shared/diagnostics/server/HAMUR_E2437.ts"
import { serverPreset } from "./config.ts"
import { storageMountDriver, unmountedHint, useStorage, type Storage } from "./storage/index.ts"

const DEFAULT_TTL = 60
const ATOMIC = ["redis", "db", "sqlite"]
const IN_PROCESS = ["memory", "fs"]
const ONE_PROCESS_PRESETS = ["bun", "node"]
const isDev = (import.meta as { dev?: boolean }).dev === true

const checked = new WeakSet<Storage>()

/** For mount `name`: why its `increment` cannot hold a lock, or `undefined` when it can. */
async function mountProblem(name: string): Promise<{ storage: string; state: string } | undefined> {
  const storage = `storage ${JSON.stringify(name)}`
  const mount = await storageMountDriver(name)
  if (!mount) return { storage, state: "is not mounted" }
  if (mount.encrypt) return { storage, state: "has encrypt, whose increment is not atomic" }
  if (ATOMIC.includes(mount.driver)) return undefined
  const preset = serverPreset()
  const inProcess = isDev || preset === undefined || ONE_PROCESS_PRESETS.includes(preset)
  if (IN_PROCESS.includes(mount.driver) && inProcess) return undefined
  const where = preset === undefined ? "" : ` on the ${preset} preset`
  return { storage, state: `uses ${mount.driver}${where}` }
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
  if (unmountedHint(name) !== undefined || !checked.has(useStorage(name))) {
    const problem = await mountProblem(name)
    if (problem) throw new DiagnosticError(HAMUR_E2437, problem)
  }
  const storage = useStorage(name)
  checked.add(storage)

  const lockKey = `lock:${key}`
  const leaseEnd = Date.now() + ttl * 1000
  if ((await storage.increment(lockKey, 1, { ttl })) !== 1) return { ran: false }
  // Past the lease the key may be another holder's, and storage has no compare-and-delete: let it expire instead.
  const release = () => (Date.now() < leaseEnd ? storage.removeItem(lockKey) : Promise.resolve())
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
