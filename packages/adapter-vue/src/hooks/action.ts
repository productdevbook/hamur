import { inject, onScopeDispose, shallowReactive, shallowRef } from "vue"
import type { HandlerForm, HamurError } from "hamur/app"
import { createForm } from "hamur/app"
import type { ActionOptions, ActionRunner, ActionValue, FailureOf, Handler } from "hamur/adapter"
import { createActionRunner, linkActionRunner, restoredResult } from "hamur/adapter"
import { AppKey, FormStatusKey, SubmittedKey } from "../keys.ts"
import { useRouter } from "./router.ts"

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const submitted = inject(SubmittedKey, null)
  const version = shallowRef(0)
  const form = createForm(fn, {
    app: inject(AppKey, null),
    submitted: () => submitted?.value ?? {},
    track: () => void version.value,
  })
  onScopeDispose(form.subscribe(() => (version.value = form.version())))
  return form
}

export interface UseActionResult<I, O> {
  readonly run: ActionRunner<I, O>["run"]
  readonly state: ActionValue<O> | undefined
  readonly pending: boolean
  readonly error: HamurError | undefined
  readonly failure: FailureOf<O> | undefined
  reset(): void
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): UseActionResult<I, O> {
  const router = useRouter()
  const { handlerState } = inject(SubmittedKey, null)?.value ?? {}
  const { instance } = options
  const app = inject(AppKey, null)
  const runner = createActionRunner(fn, {
    app,
    instance,
    options: () => options,
    refresh: () => router.refresh(),
    restored: restoredResult<O>(handlerState, fn.id, instance),
  })
  const action = shallowReactive({ ...runner.get(), run: runner.run, reset: runner.reset })
  onScopeDispose(runner.subscribe(() => Object.assign(action, runner.get())))
  const below = inject(FormStatusKey, null)
  if (below) onScopeDispose(below.owner.link(fn.id, runner, instance))
  else if (app) onScopeDispose(linkActionRunner(app, fn.id, runner, instance))
  return action as UseActionResult<I, O>
}
