import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5380 } from "../diagnostics/HAMUR_E5380.ts"
import { HAMUR_E5381 } from "../diagnostics/HAMUR_E5381.ts"
import { HAMUR_E5383 } from "../diagnostics/HAMUR_E5383.ts"

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** The body of `POST /_hamur/content/refresh`: empty, or `{ collections?: string[] }`. */
export function parseRefreshBody(text: string): { collections?: string[] } {
  if (text.trim() === "") return {}
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new DiagnosticError(HAMUR_E5383, {})
  }
  const collections = isObject(body) ? body.collections : undefined
  if (
    !isObject(body) ||
    (collections !== undefined &&
      !(Array.isArray(collections) && collections.every((name) => typeof name === "string")))
  ) {
    throw new DiagnosticError(HAMUR_E5383, {})
  }
  return collections === undefined ? {} : { collections: collections as string[] }
}

const REFUSALS = new Set<string>([HAMUR_E5380.code, HAMUR_E5381.code, HAMUR_E5383.code])

/** A refresh the client asked wrongly: the route answers it with 400. */
export const isRefreshRefusal = (error: unknown): boolean =>
  error instanceof TypeError || (error instanceof DiagnosticError && REFUSALS.has(error.code))
