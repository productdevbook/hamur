import type { QueryRecord } from "../shared/query.ts"

type QueryMethod = (this: URLSearchParams) => ReturnType<QueryRecord>

/** Older versions need the portable reader for repeated or inherited names. */
function nativeReader(): QueryRecord | undefined {
  const prototype = URLSearchParams.prototype as URLSearchParams & { toJSON?: QueryMethod }
  if (!Object.hasOwn(prototype, "toJSON")) return
  const read = prototype.toJSON
  if (typeof read !== "function") return
  const probe = read.call(new URLSearchParams("__proto__=a&__proto__=b&constructor=c"))
  const values = probe["__proto__"]
  if (
    !Object.hasOwn(probe, "__proto__") ||
    !Array.isArray(values) ||
    values.length !== 2 ||
    values[0] !== "a" ||
    values[1] !== "b" ||
    probe["constructor"] !== "c"
  )
    return
  // Bun can tag the record with Symbol.toStringTag. Expose just its fields.
  return (params) => ({ ...read.call(params) })
}

export const queryRecord = nativeReader()
