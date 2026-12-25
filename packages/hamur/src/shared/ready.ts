export type MaybePromise<T> = T | Promise<T>

export const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  ((typeof value === "object" && value !== null) || typeof value === "function") &&
  typeof (value as { then?: unknown }).then === "function"

/** `next` with `value`: at once when there is nothing to wait for, else once it settles. Takes what `await` takes, any thenable too. */
export function whenReady<T, R>(value: T | PromiseLike<T>, next: (value: T) => MaybePromise<R>): MaybePromise<R> {
  return isThenable(value) ? Promise.resolve(value).then(next) : next(value)
}

/** `work()` with one catch: a synchronous throw and a rejection both reach `caught`. */
export function catching<T>(work: () => MaybePromise<T>, caught: (error: unknown) => MaybePromise<T>): MaybePromise<T> {
  let result: MaybePromise<T>
  try {
    result = work()
  } catch (error) {
    return caught(error)
  }
  return result instanceof Promise ? result.catch(caught) : result
}
