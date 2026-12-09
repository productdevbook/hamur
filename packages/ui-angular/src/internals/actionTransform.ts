import { PendingTasks, inject } from '@angular/core'

type Action = ((...args: any[]) => unknown) | undefined

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

/**
 * The transform of an action input (decision 210): an output cannot return a promise, so an action
 * is a signal input. Each run's promise is registered with `PendingTasks`, so server rendering and
 * `whenStable()` wait for it. Called in the field's initializer (`input(undefined, { transform:
 * actionTransform<T>() })`), where `inject` works and Angular still sees an `input()` call.
 */
export function actionTransform<T extends Action>(): (action: T) => T {
  const tasks = inject(PendingTasks)
  return (action) =>
    (action &&
      ((...args: unknown[]) => {
        const result = action(...args)
        if (isThenable(result)) {
          const done = tasks.add()
          result.then(done, done)
        }
        return result
      })) as T
}
