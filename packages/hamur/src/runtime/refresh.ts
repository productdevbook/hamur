import { asyncDataKey } from "../app/async-data.ts"
import type { Handler } from "../app/server-function.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2117 } from "../shared/diagnostics/server/HAMUR_E2117.ts"
import type { HamurEvent } from "../server/event.ts"
import { clearMemo } from "../server/memo.ts"

/** A GET handler and the input a mutation named. */
export interface PrimedRead {
  fn: Handler<unknown, unknown>
  input: unknown
}

const reads = new WeakMap<HamurEvent, Map<string, PrimedRead>>()

/** Primes a read: the answer of this call carries the value of `fn(input)`, so the client's next such read sends nothing. */
export async function refresh<I>(event: HamurEvent, fn: Handler<I, unknown>, input?: I): Promise<void> {
  if (fn.method !== "GET") throw new DiagnosticError(HAMUR_E2117, { handler: fn.label ?? fn.id, method: fn.method })
  clearMemo(event)
  let primed = reads.get(event)
  if (!primed) reads.set(event, (primed = new Map()))
  primed.set(asyncDataKey(fn, input), { fn: fn as Handler<unknown, unknown>, input })
}

/** The reads `refresh` primed on this event, each key once; the caller answers them. */
export function primedReads(event: HamurEvent): Array<[key: string, read: PrimedRead]> {
  return [...(reads.get(event) ?? [])]
}
