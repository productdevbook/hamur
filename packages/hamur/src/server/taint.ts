import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2293 } from "../shared/diagnostics/texts/server.ts"
import { noteTaint } from "../shared/prerender.ts"
import type { TaintCheck } from "../shared/serialize.ts"
import { requestStore } from "./context.ts"
import { madeContext, type HamurEvent } from "./event.ts"

const objects = new WeakMap<object, string>()
const processStrings = new Map<string, string>()
const requestStrings = new WeakMap<object, Map<string, string>>()
let anyTaint = false
/** A new process-wide string can invalidate a previously checked literal. Objects are checked by identity. */
export const processTaintCount = () => processStrings.size

/**
 * The payload serializer refuses `value` from now on, failing with `message` and the path where it met it. An
 * object is kept by identity for the process; a string of at least 8 characters by value, for the current request
 * (for the process outside one).
 */
export function taint(value: object | string, message: string): void {
  noteTaint()
  if (typeof value === "string") {
    if (value.length < 8) throw new DiagnosticError(HAMUR_E2293, {})
    anyTaint = true
    const context = requestStore()?.event?.context
    let strings = processStrings
    if (context) {
      strings = requestStrings.get(context) ?? new Map()
      requestStrings.set(context, strings)
    }
    strings.set(value, message)
    return
  }
  objects.set(value, message)
  anyTaint = true
}

/** A cache fork's fresh `context` starts with the strings its caller's request tainted, so a fill refuses them too. */
export function inheritTaints(from: object, to: object): void {
  const strings = requestStrings.get(from)
  if (strings) requestStrings.set(to, new Map(strings))
}

/** The check the payload writers pass to `stringify` for `event`; it reads what is tainted when it runs. */
export function taintCheck(event: HamurEvent, dev: boolean): TaintCheck {
  let context = madeContext(event)
  return (value, path) => {
    if (!anyTaint) return
    context ??= madeContext(event)
    const message =
      typeof value === "string"
        ? ((context && requestStrings.get(context)?.get(value)) ?? processStrings.get(value))
        : objects.get(value)
    if (message === undefined) return
    const text = `${message}: ${path()} must not reach the client`
    throw createError({ status: 500, ...(dev ? { message: text } : {}), cause: new Error(text) })
  }
}
