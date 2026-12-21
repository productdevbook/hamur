import { createError, type HamurError } from "../app/error.ts"
import { ask } from "./answer-mask.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

/** The request's `timeout`, armed by a route rule and re-armed by the handler's own value. */
export interface Deadline {
  /** Aborts at the deadline with `error` as its reason. */
  controller: AbortController
  /** `event.request.signal` joined with the deadline: the handler's `ctx.signal`. */
  signal: AbortSignal
  /** Rejects with `error` at the deadline. */
  expired: Promise<never>
  error: HamurError
  timer?: ReturnType<typeof setTimeout>
}

/** A `timeout` in seconds, of a handler or a route rule. */
export const isTimeout = (value: unknown): value is number => typeof value === "number" && value > 0 && value <= 86400

/** The deadline is `seconds` from now; a deadline that already passed stays passed. */
export function armDeadline(event: HamurEvent, seconds: number): void {
  const state = eventInternals(event)
  let deadline = state.deadline
  if (!deadline) {
    const controller = new AbortController()
    let expire!: (error: HamurError) => void
    const expired = new Promise<never>((_, reject) => (expire = reject))
    expired.catch(() => {})
    const error = createError({ status: 504 })
    deadline = state.deadline = {
      controller,
      signal: AbortSignal.any([event.request.signal, controller.signal]),
      expired,
      error,
    }
    controller.signal.addEventListener("abort", () => expire(error), { once: true })
    ask(event, "deadline body")
  }
  if (deadline.controller.signal.aborted) return
  clearTimeout(deadline.timer)
  const { controller, error } = deadline
  deadline.timer = setTimeout(() => controller.abort(error), seconds * 1000)
  ;(deadline.timer as { unref?: () => void }).unref?.()
}

/** The answer is done: the deadline no longer runs. */
export function clearDeadline(event: HamurEvent): void {
  clearTimeout(eventInternals(event).deadline?.timer)
}

/** `ctx.signal`, the request's signal joined with its deadline when one is armed; on a JSON-RPC socket the peer's lifetime, since a deadline of the upgrade ended with its answer. */
export function handlerSignal(event: HamurEvent): AbortSignal {
  const state = eventInternals(event)
  return state.socketSignal ?? state.deadline?.signal ?? event.request.signal
}

/** `work`, or the 504 when the deadline passes first; `work` as it is when no deadline is armed. */
export function withinDeadline<T>(event: HamurEvent, work: Promise<T>): Promise<T> {
  const deadline = eventInternals(event).deadline
  return deadline ? Promise.race([work, deadline.expired]) : work
}

/** True for the 504 the event's deadline answered with. */
export function isDeadlineError(event: HamurEvent, error: unknown): boolean {
  return error !== undefined && eventInternals(event).deadline?.error === error
}

/** `body`, errored and its source cancelled at the deadline; the deadline is cleared when the body ends. */
export function deadlineBody(event: HamurEvent, body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const { controller: deadline, error } = eventInternals(event).deadline!
  const reader = body.getReader()
  let ended = false
  let expire: () => void = () => {}
  const end = () => {
    if (ended) return
    ended = true
    deadline.signal.removeEventListener("abort", expire)
    clearDeadline(event)
  }
  return new ReadableStream<Uint8Array>({
    start(controller) {
      expire = () => {
        if (ended) return
        end()
        controller.error(error)
        void reader.cancel(error).catch(() => {})
      }
      if (deadline.signal.aborted) expire()
      else deadline.signal.addEventListener("abort", expire, { once: true })
    },
    async pull(controller) {
      let chunk: Awaited<ReturnType<typeof reader.read>>
      try {
        chunk = await reader.read()
      } catch (cause) {
        if (ended) return
        end()
        throw cause
      }
      if (ended) return
      if (chunk.done) {
        end()
        controller.close()
      } else controller.enqueue(chunk.value)
    },
    cancel(reason) {
      end()
      return reader.cancel(reason)
    },
  })
}
