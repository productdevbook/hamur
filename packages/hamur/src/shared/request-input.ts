export const deferred = Symbol("deferred request")

export interface DeferredRequest {
  readonly [deferred]: true
  readonly method: string
  readonly url: string
  readonly headers: Pick<Headers, "get" | "has">
  readonly body: null
  readonly signal: AbortSignal
  abort(reason?: unknown): void
  current(): Request | undefined
  materialize(): Request
}

export type RequestInput = Request | DeferredRequest

/** A platform that owns the controller of an eager request can cancel it at a route deadline. */
export const requestControllers = /* @__PURE__ */ new WeakMap<Request, AbortController>()

/** A mark belongs to the Web request. Looking for one must never make that request. */
export function currentOf(input: RequestInput): Request | undefined {
  return deferred in input ? input.current() : input
}

export function requestOf(input: RequestInput): Request {
  return deferred in input ? input.materialize() : input
}
