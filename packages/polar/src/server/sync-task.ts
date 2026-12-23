import { defineTask } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { sync } from "./runtime.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** What `polar:sync` takes: with `all` every customer of Polar is read, over as many runs as that needs. */
export interface SyncPayload {
  all?: boolean
}

function isPayload(value: unknown): value is SyncPayload | undefined | null {
  if (value === undefined || value === null) return true
  if (typeof value !== "object" || Array.isArray(value)) return false
  const { all, ...others } = value as Record<string, unknown>
  return (all === undefined || typeof all === "boolean") && !Object.keys(others).length
}

/** Puts right what a webhook that never came left wrong. */
export default defineTask({
  description:
    "Read from Polar the customers that are due, or with { all: true } every customer, and the orders no webhook told of, warn of a paid order that opened nothing, send the usage not sent yet, delete at Polar the customers whose account is gone, tell the events not told yet and delete the rows of those told 100 days ago",
  async run(payload: SyncPayload | undefined, { signal, log }) {
    if (!isPayload(payload))
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "the payload of polar:sync",
        expected: "{ all?: boolean }",
        shown: String(JSON.stringify(payload)),
      })
    await sync.run({ signal, log, all: payload?.all === true })
  },
})
