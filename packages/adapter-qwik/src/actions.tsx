import {
  $,
  type QRL,
  SerializerSymbol,
  useConstant,
  useServerData,
  useSignal,
  useStore,
  useTask$,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { createActionRunner, pendingRuns, restoredResult } from "hamur/adapter"
import type { ActionRunner, ActionSnapshot, ActionValue, Handler, RestoredResult } from "hamur/adapter"
import { createForm } from "hamur/app"
import type { AppContext, HamurError, HandlerForm, HandlerFormInstance } from "hamur/app"
import { clientContext, startedClientContext } from "./client-context.ts"
import { type Context, contextOf } from "./routing.tsx"
import { useStarted } from "./started.tsx"

/** The options of `useAction`: those of the other adapters, with `onSuccess` and `onError` as QRLs. */
export interface QwikActionOptions<O> {
  /** The value of `state` before a call succeeded, which the page's state holds. */
  initial?: ActionValue<O>
  /** Keeps two uses of one handler apart, with the `instance` of a `Form`. */
  instance?: string | number
  /** `false` leaves the page's data alone after a success. Default `true`, and `false` for a `method: "GET"` handler. */
  refresh?: boolean
  onSuccess?: QRL<(value: ActionValue<O>) => void>
  onError?: QRL<(error: HamurError) => void>
}

/** What `useAction` gives: a read-only store of the calls, with `run` and `reset` as QRLs. */
export interface QwikAction<I, O> extends Readonly<ActionSnapshot<O>> {
  /** Calls the handler, after the calls before it; on a resumed page it starts the app's client first. */
  readonly run: QRL<ActionRunner<I, O>["run"]>
  /** Back to `initial`: calls that run or wait are dropped. */
  readonly reset: QRL<() => Promise<void>>
}

/** What `useForm` gives, for the component that calls it to read as it renders. */
export type QwikForm<I, O> = HandlerFormInstance<I, O> & {
  /** The form of `<Form instance={key}>` and of `useAction(fn, { instance: key })`. */
  for(key: string | number): HandlerFormInstance<I, O>
}

type Result = ActionSnapshot<any> & { run?: QRL<ActionRunner<any, any>["run"]>; reset?: QRL<() => Promise<void>> }

/** The arguments of the component's latest call, which `run` and `reset` act on. */
interface Binding {
  id: string
  handler: QRL<Handler<any, any>>
  options: QwikActionOptions<any>
}

/** The handler of the render; Qwik waits for a promise a render throws and renders again. */
function handlerOf<I, O>(handler: QRL<Handler<I, O>>): Handler<I, O> {
  if (!handler.resolved) throw handler.resolve()
  return handler.resolved
}

const runners = new WeakMap<Binding, { runner: ActionRunner<any, any>; stop: () => void }>()

/** The runner behind `result`, made at the first call from what the page shows. */
async function runnerOf(result: Result, latest: { current: Binding }): Promise<ActionRunner<any, any>> {
  const binding = latest.current
  const { state, error, failure } = result
  const [{ app, navigator }, fn] = await Promise.all([clientContext(), binding.handler.resolve()])
  const existing = runners.get(binding)
  if (existing) return existing.runner
  const restored: RestoredResult<any> = error ? { error } : failure ? { failure } : { state }
  const runner = createActionRunner(fn, {
    app,
    instance: binding.options.instance,
    options: () => {
      const { initial, refresh, onSuccess, onError } = binding.options
      return {
        initial,
        refresh,
        onSuccess: (value) => void onSuccess?.(value),
        onError: (error) => void onError?.(error),
      }
    },
    refresh: () => navigator.refresh(),
    restored,
  })
  if (latest.current === binding) {
    const stop = runner.subscribe(() => Object.assign(result, runner.get()))
    runners.set(binding, { runner, stop })
  }
  return runner
}

/**
 * Calls of a handler: `useAction($(addTodo))` takes it as a QRL, since the page's state cannot hold the function. The store
 * has `state`, `pending`, `error` and `failure`, and shows the result of a `Form` of the same handler and `instance` that
 * the page was rendered for.
 */
export function useAction<I, O>(
  handler: QRL<Handler<I, O>>,
  options: QwikActionOptions<O> = {},
): Readonly<QwikAction<I, O>> {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const fn = handlerOf(handler)
  const latest = useConstant(() => ({ current: { id: fn.id, handler, options } as Binding }))
  const initial = () => {
    const restored = restoredResult<O>(handlerStateOf(ctx), fn.id, options.instance)
    return {
      state: restored && "state" in restored ? restored.state : options.initial,
      pending: false,
      error: restored?.error,
      failure: restored?.failure,
    }
  }
  const result = useStore<Result>(initial, { deep: false })
  const binding = latest.current
  if (binding.id !== fn.id || binding.options.instance !== options.instance) {
    runners.get(binding)?.stop()
    latest.current = { id: fn.id, handler, options }
    Object.assign(result, initial())
  } else Object.assign(binding, { handler, options })
  if (!result.run) {
    result.run = $(async (...args: unknown[]) => (await runnerOf(result, latest)).run(...args))
    result.reset = $(async () => (await runnerOf(result, latest)).reset())
  }
  return result as unknown as QwikAction<I, O>
}

/** The result of the post the page was rendered for. */
const handlerStateOf = (ctx: Context): unknown => ("payload" in ctx ? ctx.payload?.handlerState : undefined)

const forms = new WeakMap<object, { id: string; form: HandlerForm<any, any> }>()

/** The form behind the component whose changes `version` counts; it reads no more of the handler than its id. */
function formOf<I, O>(version: object, id: string, app: AppContext, handlerState: unknown): HandlerForm<I, O> {
  const existing = forms.get(version)
  if (existing?.id === id) return existing.form
  const form = createForm({ id } as Handler<I, O>, { app, submitted: () => ({ handlerState }) })
  forms.set(version, { id, form })
  return form
}

/** Qwik writes what a JSX expression reads into the page's state: of a form, the values and not the field helpers. */
const serializable = <I, O>(form: HandlerFormInstance<I, O>): HandlerFormInstance<I, O> => {
  return {
    fields: form.fields,
    get pending() {
      return form.pending
    },
    get result() {
      return form.result
    },
    [SerializerSymbol]: () => ({ pending: form.pending, result: form.result }),
  } as HandlerFormInstance<I, O>
}

/**
 * The fields of a `Form` and the result of its post: `useForm($(signup))` takes the handler as a QRL. The component renders
 * again when a call of the handler starts or ends.
 */
export function useForm<I, O>(handler: QRL<Handler<I, O>>): QwikForm<I, O> {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const id = handlerOf(handler).id
  const current = useSignal(id)
  current.value = id
  const version = useSignal(0)
  const started = useStarted()
  void version.value
  const form = formOf<I, O>(version, id, ctx.app, handlerStateOf(ctx))
  useTask$(({ track, cleanup }) => {
    const id = track(() => current.value)
    const client = track(() => started.value) ? startedClientContext() : undefined
    if (isServer || !client) return
    const form = formOf(version, id, client.app, handlerStateOf(client))
    cleanup(form.subscribe(() => void version.value++))
    if (pendingRuns(client.app).some((run) => run.fn.id === id)) version.value++
  })
  return Object.assign(serializable(form), { for: (key: string | number) => serializable(form.for(key)) })
}
