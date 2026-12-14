import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2293 } from "../shared/diagnostics/server/HAMUR_E2293.ts"
import { noteTaint } from "../shared/prerender.ts"
import type { TaintCheck } from "../shared/serialize.ts"
import { requestStore } from "./context.ts"
import type { HamurEvent } from "./event.ts"

const objects = new WeakMap<object, string>()
const processStrings = new Map<string, string>()
const requestStrings = new WeakMap<object, Map<string, string>>()
const checks = new WeakMap<object, TaintCheck>()
let anyObject = false

/**
 * The payload serializer refuses `value` from now on, failing with `message` and the path where it met it. An
 * object is kept by identity for the process; a string of at least 8 characters by value, for the current request
 * (for the process outside one).
 */
export function taint(value: object | string, message: string): void {
  noteTaint()
  if (typeof value === "string") {
    if (value.length < 8) throw new DiagnosticError(HAMUR_E2293, {})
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
  anyObject = true
}

/** A cache fork's fresh `context` starts with the strings its caller's request tainted, so a fill refuses them too. */
export function inheritTaints(from: object, to: object): void {
  const strings = requestStrings.get(from)
  if (strings) requestStrings.set(to, new Map(strings))
}

/** The check the payload writers pass to `stringify` for `event`, one per request; it reads what is tainted when it runs. */
export function taintCheck(event: HamurEvent, dev: boolean): TaintCheck {
  const context = event.context
  let check = checks.get(context)
  if (check) return check
  check = (value, path) => {
    const message =
      typeof value === "string"
        ? (requestStrings.get(context)?.get(value) ?? processStrings.get(value))
        : anyObject
          ? objects.get(value)
          : undefined
    if (message === undefined) return
    const text = `${message}: ${path()} must not reach the client`
    throw createError({ status: 500, ...(dev ? { message: text } : {}), cause: new Error(text) })
  }
  checks.set(context, check)
  return check
}
