import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2480 } from "./diagnostics/server/HAMUR_E2480.ts"
import {
  assertPayloadTypeName,
  transport,
  type PayloadReducer,
  type PayloadReviver,
  type Transport,
} from "./payload-types.ts"

/** `#hamur/transport` calls it at load with every `app/transport.ts` of the app and its layers; a later call replaces the table. */
export function setTransport(sources: ReadonlyArray<readonly [file: string, transport: Transport | undefined]>): void {
  const reducers = new Map<string, PayloadReducer>()
  const revivers = new Map<string, PayloadReviver>()
  const files = new Map<string, string>()
  for (const [file, entries] of sources) {
    for (const name of Object.keys(entries ?? {})) {
      assertPayloadTypeName(name)
      const entry = entries![name]!
      if (files.has(name)) throw new Error(`transport "${name}" is defined in ${files.get(name)} and ${file}`)
      if (typeof entry?.encode !== "function" || typeof entry.decode !== "function")
        throw new DiagnosticError(HAMUR_E2480, { name, file })
      files.set(name, file)
      reducers.set(name, (value) => entry.encode(value))
      revivers.set(name, (data) => entry.decode(data))
    }
  }
  transport.reducers = reducers
  transport.revivers = revivers
}
