import type { QueryRecord } from "../runtime/function-route.ts"

// Older runtimes can use the portable reader. Check repeated and inherited names once at startup.
function nativeReader(): QueryRecord | undefined {
  const prototype = URLSearchParams.prototype as URLSearchParams & { toJSON?: QueryRecordMethod }
  if (!Object.hasOwn(prototype, "toJSON") || typeof prototype.toJSON !== "function") return
  const read = prototype.toJSON
  const probe = read.call(new URLSearchParams("__proto__=a&__proto__=b&constructor=c"))
  const values = probe["__proto__"]
  if (
    !Object.hasOwn(probe, "__proto__") ||
    !Array.isArray(values) ||
    values.join() !== "a,b" ||
    probe["constructor"] !== "c"
  )
    return
  // Bun can tag the record with Symbol.toStringTag. Only expose the query fields to the handler.
  return (params) => ({ ...read.call(params) })
}

type QueryRecordMethod = (this: URLSearchParams) => ReturnType<QueryRecord>
export const queryRecord = nativeReader()
