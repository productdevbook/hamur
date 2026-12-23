import { getContext, onDestroy, untrack } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type { HandlerForm, HamurError } from "hamur/app"
import { createForm } from "hamur/app"
import type { ActionOptions, ActionRunner, ActionValue, FailureOf, FormStatusStore, Handler } from "hamur/adapter"
import { createActionRunner, linkActionRunner, restoredResult, routerFrom } from "hamur/adapter"
import { FORM_STATUS_KEY, useAppState } from "../contexts.ts"

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const read = useAppState("useForm")
  const form: HandlerForm<I, O> = createForm(fn, {
    app: untrack(read).app,
    submitted: () => untrack(read),
    track: () => subscribe(),
  })
  const subscribe = createSubscriber((update) => form.subscribe(update))
  return form
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): {
  readonly run: ActionRunner<I, O>["run"]
  readonly state: ActionValue<O> | undefined
  readonly pending: boolean
  readonly error: HamurError | undefined
  readonly failure: FailureOf<O> | undefined
  reset(): void
} {
  const read = useAppState("useAction")
  const { handlerState } = untrack(read)
  const { instance } = options
  const runner = createActionRunner(fn, {
    app: untrack(read).app,
    instance,
    options: () => options,
    refresh: () => routerFrom(read().router).refresh(),
    restored: restoredResult<O>(handlerState, fn.id, instance),
  })
  const below = getContext<FormStatusStore | null | undefined>(FORM_STATUS_KEY)
  onDestroy(
    below ? below.owner.link(fn.id, runner, instance) : linkActionRunner(untrack(read).app, fn.id, runner, instance),
  )
  const subscribe = createSubscriber((update) => runner.subscribe(update))
  const action = { run: runner.run, reset: runner.reset }
  for (const field of ["state", "pending", "error", "failure"] as const)
    Object.defineProperty(action, field, {
      get: () => {
        subscribe()
        return runner.get()[field]
      },
      enumerable: true,
    })
  return action as ReturnType<typeof useAction<I, O>>
}
