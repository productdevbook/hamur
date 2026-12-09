/** The navigator's side of a server function call. */
export interface FunctionPage {
  /** Asked as a call is made; for a call of a shared or client load, the hold that takes its redirect (`true`: the stub only rejects). */
  redirectHold?(signal?: AbortSignal): ((to: string) => boolean) | undefined
  /** Asked as a call is made; for a call of a shared load, where the status of its value answer goes (the route's status of that navigation). */
  statusNote?(signal?: AbortSignal): ((status: number) => void) | undefined
  /** Called as a call whose `refresh` is true is sent: starts loading the refresh feature, so the refresh after its answer does not wait for the chunk. */
  loadRefresh?(): void
}

const primed = new Map<string, unknown>()
let primedSince = 0

/** What a request notes as it goes out; its answer primes only while this has not moved. */
export const primedEpoch = (): number => primedSince

/** The `reads` of an answer, by async-data key, unless a mutation or a navigation started after the request. */
export function primeReads(reads: ReadonlyArray<readonly [string, unknown]>, epoch: number): void {
  if (epoch !== primedSince) return
  for (const [key, value] of reads) primed.set(key, value)
}

/** The value primed for `key`, once. */
export function takePrimedRead(key: string): { value: unknown } | undefined {
  if (!primed.has(key)) return undefined
  const value = primed.get(key)
  primed.delete(key)
  return { value }
}

/** A mutation or a navigation ends what an earlier answer primed, and what one still in flight would. */
export function dropPrimedReads(): void {
  primedSince++
  primed.clear()
}

export const hasPrimedReads = (): boolean => primed.size > 0

let functionPage: FunctionPage | undefined

/** Set by the navigator while it runs; `undefined` where nothing navigates (the server, a script-free page). */
export function setFunctionPage(page: FunctionPage | undefined): void {
  functionPage = page
}

export function getFunctionPage(): FunctionPage | undefined {
  return functionPage
}
