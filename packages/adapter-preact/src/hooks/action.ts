import { useContext, useEffect, useMemo, useRef, useState as useLocalState } from "preact/hooks"
import type { ActionOptions, ActionRunner, ActionValue, FailureOf, Handler } from "hamur/adapter"
import { requireApp, createActionRunner, linkActionRunner, restoredResult } from "hamur/adapter"
import type { HandlerForm, HamurError } from "hamur/app"
import { createForm } from "hamur/app"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { AppContextContext, FormStatusContext, SubmittedContext } from "../contexts.ts"
import { useRouter } from "./router.ts"

export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O> {
  const app = useContext(AppContextContext)
  if (!app) requireApp("useForm", HAMUR_E4401)
  const current = useContext(SubmittedContext)
  const submitted = useRef(current)
  submitted.current = current
  const form = useMemo(() => createForm(fn, { app, submitted: () => submitted.current }), [fn, app])
  const [, setVersion] = useLocalState(form.version())
  useEffect(() => {
    setVersion(form.version())
    return form.subscribe(() => setVersion(form.version()))
  }, [form])
  return form
}

export interface UseActionResult<I, O> {
  run: ActionRunner<I, O>["run"]
  state: ActionValue<O> | undefined
  pending: boolean
  error: HamurError | undefined
  failure: FailureOf<O> | undefined
  reset(): void
}

export function useAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): UseActionResult<I, O> {
  const { instance } = options
  const router = useRouter()
  const latest = useRef({ options, router })
  latest.current = { options, router }
  const { handlerState } = useContext(SubmittedContext)
  const app = useContext(AppContextContext)
  const runner = useMemo(
    () =>
      createActionRunner(fn, {
        app,
        instance,
        options: () => latest.current.options,
        refresh: () => latest.current.router.refresh(),
        restored: restoredResult<O>(handlerState, fn.id, instance),
      }),
    [fn, instance, app],
  )
  const [snapshot, setSnapshot] = useLocalState(runner.get())
  const below = useContext(FormStatusContext)
  useEffect(() => {
    setSnapshot(runner.get())
    const unlink = below
      ? below.owner.link(fn.id, runner, instance)
      : app
        ? linkActionRunner(app, fn.id, runner, instance)
        : undefined
    const stop = runner.subscribe(() => setSnapshot(runner.get()))
    return () => {
      stop()
      unlink?.()
    }
  }, [runner, app, below, fn, instance])
  const { state, pending, error, failure } = snapshot
  return useMemo(
    () => ({ run: runner.run, state, pending, error, failure, reset: runner.reset }),
    [runner, state, pending, error, failure],
  )
}
