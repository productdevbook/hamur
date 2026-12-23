import { DiagnosticError } from "hamur/server/internal"
import { isRateLimited, isUnreadable, PolarRefusedError } from "./request.ts"

/** After how many calls in a row without an answer Polar is down, and not only what they asked for. */
const DOWN_AFTER = 3

/** What a run of `polar:sync` knows of Polar. */
export interface Asking {
  /** `false` once nothing more is worth asking in this run. */
  readonly open: boolean
  /** Polar has answered in this run, so a call it did not answer is about what was asked. */
  answered: boolean
  /** The first error that is not of a Polar without an answer. */
  error: { value: unknown } | undefined
  heard(): void
  failed(error: unknown): void
  /** Asks on after calls without an answer that may have been about what they asked for. */
  again(): void
}

/** Whether `error` is about the one thing that was asked for, and not about the token, the version or the number of calls. */
export const isAboutOne = (error: unknown): boolean => !(error instanceof DiagnosticError) && !isRateLimited(error)

export function createAsking(): Asking {
  const counted = new Set<unknown>()
  let unanswered = 0
  let ended = false
  return {
    get open() {
      return !ended && unanswered < DOWN_AFTER
    },
    answered: false,
    error: undefined,

    heard() {
      this.answered = true
      unanswered = 0
    },

    failed(error) {
      if (counted.has(error)) return
      counted.add(error)
      if (error instanceof PolarRefusedError || isUnreadable(error)) return this.heard()
      if (isRateLimited(error)) {
        ended = true
        return
      }
      const isDown = (error as { status?: unknown } | null)?.status === 503
      if (!isDown) this.error ??= { value: error }
      // A token without one scope can still ask for the rest.
      if (error instanceof DiagnosticError) ended ||= error.code !== "HAMUR_E7215"
      else unanswered++
    },

    again() {
      unanswered = 0
    },
  }
}
