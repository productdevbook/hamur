import type { AppContext } from "./app.ts"
import { logClient } from "./client-log.ts"
import { createError } from "./error.ts"
import {
  assertPayloadTypeName,
  createPayloadTypes,
  isTransportType,
  type PayloadReducer,
  type PayloadReviver,
  type PayloadTypes,
} from "../shared/serialize.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3047 } from "../shared/diagnostics/client/HAMUR_E3047.ts"
import { HAMUR_E3048 } from "../shared/diagnostics/client/HAMUR_E3048.ts"
import { HAMUR_W3008 } from "../shared/diagnostics/client/HAMUR_W3008.ts"

const registered = new WeakMap<AppContext, PayloadTypes>()

/** What the server parses from a request: a type with no reviver is a 400 naming it, never plain data in its place. */
export const SERVER_INPUT_TYPES: PayloadTypes = {
  reducers: new Map(),
  revivers: new Map(),
  bounded: true,
  onMissing(name) {
    throw createError({
      status: 400,
      message: `payload type "${name}" has no reviver on the server; define it in app/transport.ts`,
    })
  },
}
const warned = new Set<string>()

/** The plugin registrations of an app context, which the serializer of its request or page reads. */
export function payloadTypesOf(app: AppContext): PayloadTypes {
  let types = registered.get(app)
  if (!types) registered.set(app, (types = createPayloadTypes()))
  return types
}

function register<K extends "reducers" | "revivers">(
  app: AppContext,
  kind: K,
  name: string,
  fn: PayloadTypes[K] extends Map<string, infer F> ? F : never,
): void {
  assertPayloadTypeName(name)
  const own = payloadTypesOf(app)[kind] as Map<string, unknown>
  if (own.has(name) || isTransportType(name)) throw new DiagnosticError(HAMUR_E3047, { name })
  if (typeof fn !== "function") throw new DiagnosticError(HAMUR_E3048, { name })
  own.set(name, fn)
}

/** `reduce` returns the data that stands for `value`, or `false` when `value` is not this type. */
export function definePayloadReducer(app: AppContext, name: string, reduce: (value: unknown) => unknown): void {
  register(app, "reducers", name, reduce as PayloadReducer)
}

/** `revive` turns the data a reducer of the same name wrote back into the value. */
export function definePayloadReviver(app: AppContext, name: string, revive: (data: any) => unknown): void {
  register(app, "revivers", name, revive as PayloadReviver)
}

/** The dev client's note for a payload type it cannot revive, once per name and page load. */
export function warnMissingReviver(name: string): void {
  if (warned.has(name)) return
  warned.add(name)
  logClient("warn", `[hamur] ${diagnostic(HAMUR_W3008, { name })}`)
}
