import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2490 } from "../shared/diagnostics/server/HAMUR_E2490.ts"
import { catching, whenReady, type MaybePromise } from "../shared/ready.ts"
import { isRewrite } from "./redirect.ts"

/** What a handler threw; a `rewrite()` becomes the error it is, since a handler has no page to render in its place. */
export function withoutRewrite(raw: unknown, handler = "A server function"): unknown {
  if (!isRewrite(raw)) return raw
  return new DiagnosticError(HAMUR_E2490, { handler, target: JSON.stringify(raw.location ?? raw.to) })
}

/** `work()`, which fails when it returns or throws a `rewrite()`; a value that is ready stays so. */
export function refusingRewrite<T>(work: () => MaybePromise<T>, handler?: string): MaybePromise<T> {
  return catching(
    () =>
      whenReady<T, T>(work(), (value) => {
        if (isRewrite(value)) throw value
        return value
      }),
    (raw) => {
      throw withoutRewrite(raw, handler)
    },
  )
}
