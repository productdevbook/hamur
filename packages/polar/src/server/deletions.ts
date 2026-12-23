import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import { clearMemo, DiagnosticError } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import { runningEvent } from "./access.ts"
import type { Asking } from "./asking.ts"
import { dueDeletions, markDeleted, moveDeletion, type DueDeletion } from "./copy.ts"
import { customerId } from "./customer.ts"
import { customerPath } from "./read-state.ts"
import { isMissing, PolarRefusedError, refused, type PolarCall } from "./request.ts"

export interface DeletionsOptions {
  server: PolarServer
  database(): Database
  call: PolarCall
  /** Runs `work` once the answer of the request is sent, or at once where there is no request. */
  later(work: () => Promise<void>): Promise<void> | void
  log(): Logger
  now(): number
}

export interface Deletions {
  deleteCustomer(id: string | number): Promise<void>
  /** Deletes at Polar the customers that are due. */
  sendDue(run: { asking: Asking; goesOn(): boolean }): Promise<void>
}

const MINUTE = 60_000
/** Longer than the request can take, so that a claim lapses only when its process is gone. */
const CLAIM = 2 * MINUTE
/** When a deletion is tried again that Polar did not answer, and one it refused. */
const UNANSWERED = 10 * MINUTE
const REFUSED = 60 * MINUTE
const MOST = 100

/** Ends what a customer has here, and later at Polar. */
export function createDeletions({ server, database, call, later, log, now }: DeletionsOptions): Deletions {
  const at = (ms = 0) => new Date(now() + ms)

  /** Deletes the customer at Polar, which ends their subscriptions, unless another call does. A failure leaves it for later and is thrown. */
  async function remove(due: DueDeletion): Promise<void> {
    const until = at(CLAIM)
    if (!(await moveDeletion(database(), server, due, until))) return
    const claimed = { id: due.id, read: until }
    try {
      const path = customerPath(due.id)
      const answer = await call("DELETE", path, { query: { anonymize: true } })
      if (!answer.ok && !isMissing(answer)) throw refused("DELETE", path, answer)
      await moveDeletion(database(), server, claimed, null)
    } catch (error) {
      const wait = error instanceof PolarRefusedError ? REFUSED : UNANSWERED
      await moveDeletion(database(), server, claimed, at(wait)).catch(() => {})
      throw error
    }
  }

  async function removeNow(id: string): Promise<void> {
    try {
      for (const due of await dueDeletions(database(), server, at(), 1, id)) await remove(due)
    } catch (error) {
      // A Polar that is down is in the log already.
      if ((error as { status?: unknown } | null)?.status !== 503)
        log().error(`polar: a customer is not deleted at Polar yet, polar:sync does it: ${(error as Error).message}`)
    }
  }

  return {
    async deleteCustomer(given) {
      const id = customerId("deleteCustomer: the ID", given)
      // Before anything is written, since Polar could never be asked to delete it.
      customerPath(id)
      await markDeleted(database(), server, id, at())
      const event = runningEvent()
      if (event) clearMemo(event)
      void later(() => removeNow(id))
    },

    async sendDue({ asking, goesOn }) {
      for (const due of await dueDeletions(database(), server, at(), MOST)) {
        if (!goesOn()) return
        try {
          await remove(due)
          asking.heard()
        } catch (error) {
          asking.failed(error)
          if (error instanceof DiagnosticError) return
          if (error instanceof PolarRefusedError) log().error(`polar: ${error.message}`)
        }
      }
    },
  }
}
