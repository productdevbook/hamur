import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3055 } from "../shared/diagnostics/client/HAMUR_E3055.ts"
/**
 * Import guards: the build rewrites the call of the wrong side before this runs (and drops the imports used
 * only inside it); these are what a call the build did not see (a package, a dynamic call) does.
 */
export function serverOnly<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  if (import.meta.server) return fn
  return () => {
    throw new DiagnosticError(HAMUR_E3055, { name: "serverOnly()", side: "in the browser" })
  }
}

export function clientOnly<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  if (!import.meta.server) return fn
  return () => {
    throw new DiagnosticError(HAMUR_E3055, { name: "clientOnly()", side: "on the server" })
  }
}

export function isomorphic<T>(implementations: { server: T; client: T }): T {
  return import.meta.server ? implementations.server : implementations.client
}
