import type { FormNavigation } from "./forms.ts"

/** The navigator's side of a server function call. */
export interface FunctionPage {
  /** Asked as a call is made; for a call of a shared or client load, the hold that takes its redirect (`true`: the stub only rejects). */
  redirectHold?(signal?: AbortSignal): ((to: string) => boolean) | undefined
  /** Asked as a call is made; for a call of a shared load, where the status of its value answer goes (the route's status of that navigation). */
  statusNote?(signal?: AbortSignal): ((status: number) => void) | undefined
  /** Called as a call whose `refresh` is true is sent: starts loading the refresh feature, so the refresh after its answer does not wait for the chunk. */
  loadRefresh?(): void
  /** How many navigations and back or forward steps have started, noted as a call is made and compared when its answer is a redirect. */
  navigations?(): number
  /** Opens the redirect of a call that may have written: every loader runs and no blocker is asked. */
  openRedirect?(to: string, options: FormNavigation & { external?: boolean; document?: true }): Promise<unknown>
  /** `refresh()` of the page on screen once the navigation that runs ended, for a redirect that is not followed. */
  refreshAfterNavigation?(): Promise<void>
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

let pastCaches = 0

/** Runs the start of the calls of a refresh: a stub called inside it asks the server, also while an answer in the browser's HTTP cache is young. */
export function pastCache<T>(start: () => T): T {
  pastCaches++
  try {
    return start()
  } finally {
    pastCaches--
  }
}

export const isPastCache = (): boolean => pastCaches > 0

let functionPage: FunctionPage | undefined

/** Set by the navigator while it runs; `undefined` where nothing navigates (the server, a script-free page). */
export function setFunctionPage(page: FunctionPage | undefined): void {
  functionPage = page
}

export function getFunctionPage(): FunctionPage | undefined {
  return functionPage
}
