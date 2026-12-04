import { AsyncLocalStorage } from "node:async_hooks"
import { sharedRequestContext, type RequestStore } from "../../packages/hamur/src/server/context.ts"
import { createEvent, type HamurEvent } from "../../packages/hamur/src/server/event.ts"
import { setRequestScopedFlights } from "../../packages/hamur/src/server/in-flight.ts"

export const CROSS_REQUEST =
  "This promise was created by a request that has since ended, so it can never settle. With the handle_cross_request_promise_resolution compatibility flag, a promise can only settle in the request that created it, and settling it after that request ends is dropped."

interface Owner {
  ended: boolean
  pending: Set<{ timer: ReturnType<typeof setTimeout>; reject: (error: Error) => void }>
}

export interface WorkerdRequest {
  event: HamurEvent
  /** What the request handed to `waitUntil`. */
  waits: Promise<unknown>[]
  /** Runs `fn` as this request, with its event in Hamur's request context; `io()` there is this request's I/O. */
  run<R>(fn: () => R): R
  /**
   * Ends the request. Its I/O still pending rejects with workerd's error, which is what any other request awaiting a promise of this
   * one gets; with `drop` it never settles, which is what the request's own code gets (workerd drops it).
   */
  end(options?: { drop?: boolean }): void
}

/**
 * workerd's cross-request rule in one isolate: each request owns the I/O it starts (`io`), and once it ended that I/O never settles
 * for it and fails every other request awaiting it with workerd's error. Turns on Hamur's request-scoped flights; `close` turns them off.
 */
export function fakeWorkerd() {
  setRequestScopedFlights(true)
  const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
  const owners = new AsyncLocalStorage<Owner>()

  function request(path = "/"): WorkerdRequest {
    const owner: Owner = { ended: false, pending: new Set() }
    const waits: Promise<unknown>[] = []
    const event = createEvent(new Request(`http://localhost${path}`), {
      waitUntil: (promise) => void waits.push(promise),
    })
    return {
      event,
      waits,
      run: (fn) => owners.run(owner, () => context.run({ event }, fn)),
      end(options) {
        owner.ended = true
        for (const entry of owner.pending) {
          clearTimeout(entry.timer)
          if (!options?.drop) entry.reject(new Error(CROSS_REQUEST))
        }
        owner.pending.clear()
      },
    }
  }

  /** I/O of the request running now that answers `value` after `ms`; a request that ended can start none. */
  function io<T>(value: T, ms = 1): Promise<T> {
    const owner = owners.getStore()
    if (owner?.ended) return Promise.reject(new Error(CROSS_REQUEST))
    return new Promise<T>((resolve, reject) => {
      const entry = {
        timer: setTimeout(() => {
          owner?.pending.delete(entry)
          resolve(value)
        }, ms),
        reject,
      }
      owner?.pending.add(entry)
    })
  }

  return { request, io, close: () => setRequestScopedFlights(false) }
}
