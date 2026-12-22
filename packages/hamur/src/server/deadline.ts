import type { RequestInput } from "../shared/request-input.ts"
import { createError, type HamurError } from "../app/error.ts"
import type { MaybePromise } from "../shared/ready.ts"
import { ask } from "./answer-mask.ts"
import { inputOf, eventInternals, type HamurEvent } from "./event.ts"

/** The request's `timeout`, armed by a route rule and re-armed by the handler's own value. */
export class Deadline {
  readonly error = createError({ status: 504 })
  /** Rejects with `error` at the deadline. */
  readonly expired: Promise<never>
  passed = false
  timer: ReturnType<typeof setTimeout> | undefined = undefined
  readonly #request: RequestInput
  readonly #expire: (error: HamurError) => void
  #controller: AbortController | undefined = undefined
  #signal: AbortSignal | undefined = undefined
  #route: Pick<AbortController, "abort"> | undefined = undefined

  /** Only the platform can abort a real request. A replacement keeps its own lifetime. */
  bind(input: RequestInput, controller: Pick<AbortController, "abort">): boolean {
    if (this.#request !== input) return false
    this.#route = controller
    if (this.passed) controller.abort(this.error)
    return true
  }

  constructor(request: RequestInput) {
    const { promise, reject } = Promise.withResolvers<never>()
    promise.catch(() => {})
    this.#request = request
    this.expired = promise
    this.#expire = reject
  }

  /** The signal of the request joined with the deadline: the handler's `ctx.signal`. Made at its first read. */
  get signal(): AbortSignal {
    return (this.#signal ??= AbortSignal.any([this.#request.signal, (this.#controller = new AbortController()).signal]))
  }

  /** `seconds` from now; a deadline that already passed stays passed. */
  arm(seconds: number): void {
    if (this.passed) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.#pass(), seconds * 1000)
    ;(this.timer as { unref?: () => void }).unref?.()
  }

  /** Without a read before it the signal is settled now, so a request aborted later does not take over the reason. */
  #pass(): void {
    this.passed = true
    this.#expire(this.error)
    this.#route?.abort(this.error)
    if (this.#controller) return this.#controller.abort(this.error)
    const { signal } = this.#request
    this.#signal = signal.aborted ? signal : AbortSignal.abort(this.error)
  }
}

/** The deadline of the request is `seconds` from now. */
export function armDeadline(event: HamurEvent, seconds: number): void {
  const state = eventInternals(event)
  if (!state.deadline) {
    state.deadline = new Deadline(inputOf(event))
    ask(event, "deadline body")
  }
  state.deadline.arm(seconds)
}

/** The answer is done: the deadline no longer runs. */
export function clearDeadline(event: HamurEvent): void {
  clearTimeout(eventInternals(event).deadline?.timer)
}

/** What has `ctx.signal`, not read yet: the request, or its deadline when one is armed; on a JSON-RPC socket the peer's lifetime, since a deadline of the upgrade ended with its answer. */
export function signalOwner(event: HamurEvent): { readonly signal: AbortSignal } {
  const { socketSignal, deadline } = eventInternals(event)
  return socketSignal ? { signal: socketSignal } : (deadline ?? inputOf(event))
}

/** `work`, or the 504 when the deadline passes first, which cancels the body of a `Response` that comes later; `work` as it is when no deadline is armed. */
export function withinDeadline<T>(event: HamurEvent, work: Promise<T>): Promise<T>
export function withinDeadline<T>(event: HamurEvent, work: MaybePromise<T>): MaybePromise<T>
export function withinDeadline<T>(event: HamurEvent, work: MaybePromise<T>): MaybePromise<T> {
  const deadline = eventInternals(event).deadline
  if (!deadline) return work
  const first = Promise.race([work, deadline.expired])
  first.catch((error: unknown) => {
    if (error === deadline.error) void Promise.resolve(work).then(discard, () => {})
  })
  return first
}

function discard(late: unknown): void {
  if (late instanceof Response) void late.body?.cancel().catch(() => {})
}

/** True for the 504 the event's deadline answered with. */
export function isDeadlineError(event: HamurEvent, error: unknown): boolean {
  return error !== undefined && eventInternals(event).deadline?.error === error
}

/** `body`, errored and its source cancelled at the deadline; the deadline is cleared when the body ends. */
export function deadlineBody(event: HamurEvent, body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const deadline = eventInternals(event).deadline!
  const reader = body.getReader()
  let ended = false
  const end = () => {
    ended = true
    clearDeadline(event)
  }
  return new ReadableStream<Uint8Array>({
    start(controller) {
      void deadline.expired.catch((error: HamurError) => {
        if (ended) return
        end()
        controller.error(error)
        void reader.cancel(error).catch(() => {})
      })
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
