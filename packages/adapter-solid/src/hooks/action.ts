import type { Accessor } from "solid-js"
import { createSignal, onSettled, untrack, useContext } from "solid-js"
import type { FieldsOf, HandlerFormInstance, HamurError } from "hamur/app"
import { createForm } from "hamur/app"
import type { ActionOptions, ActionRunner, ActionValue, FailureOf, Handler } from "hamur/adapter"
import { createActionRunner, linkActionRunner, restoredResult } from "hamur/adapter"
import { FormStatusContext, useAppState } from "../contexts.ts"
import { external } from "./shared.ts"
import { useRouter } from "./router.ts"

interface UseFormInstance<I, O> {
  readonly fields: FieldsOf<I>
  pending: Accessor<boolean>
  result: Accessor<HandlerFormInstance<I, O>["result"]>
}

export function useForm<I, O>(
  fn: Handler<I, O>,
): UseFormInstance<I, O> & { for(key: string | number): UseFormInstance<I, O> } {
  const read = useAppState("useForm")
  const [version, setVersion] = createSignal(0)
  const form = createForm(fn, { app: untrack(read).app, submitted: () => untrack(read), track: version })
  onSettled(() => form.subscribe(() => setVersion(form.version())))
  const accessors = (instance: HandlerFormInstance<I, O>) => ({
    get fields() {
      return instance.fields
    },
    pending: () => instance.pending,
    result: () => instance.result,
  })
  return { ...accessors(form), for: (key) => accessors(form.for(key)) }
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): {
  run: ActionRunner<I, O>["run"]
  state: Accessor<ActionValue<O> | undefined>
  pending: Accessor<boolean>
  error: Accessor<HamurError | undefined>
  failure: Accessor<FailureOf<O> | undefined>
  reset(): void
} {
  const router = useRouter()
  const app = untrack(useAppState("useAction")).app
  const below = useContext(FormStatusContext)
  const { handlerState } = untrack(useAppState("useAction"))
  const { instance } = options
  const runner = createActionRunner(fn, {
    app,
    instance,
    options: () => options,
    refresh: () => router.refresh(),
    restored: restoredResult<O>(handlerState, fn.id, instance),
  })
  const snapshot = external(runner.get, runner.subscribe)
  onSettled(() => (below ? below.owner.link(fn.id, runner, instance) : linkActionRunner(app, fn.id, runner, instance)))
  return {
    run: runner.run,
    reset: runner.reset,
    state: () => snapshot().state,
    pending: () => snapshot().pending,
    error: () => snapshot().error,
    failure: () => snapshot().failure,
  }
}
