import { isActionFailure, fail, type ActionFailure } from "./action.ts"
import { logClient } from "./client-log.ts"
import { toHamurError, type HamurError } from "./error.ts"
import { getFunctionPage } from "./function-page.ts"
import { reportRun, startRun, storeKey, type PendingRun } from "./optimistic.ts"
import { isRedirect, type HamurRedirect } from "./redirect.ts"
import type { Serialized } from "./serialized.ts"
import { formNavigation } from "./forms.ts"
import type { FollowInit } from "./server-function-call.ts"
import type { Handler } from "./server-function.ts"

/** The options of `useAction(fn, options)`. */
export interface ActionOptions<O> {
  /** The value of `state` before a call succeeded. */
  initial?: ActionValue<O>
  onSuccess?(value: ActionValue<O>): void
  onError?(error: HamurError): void
  /** `false` leaves the page's data alone after a success. Default `true`, and `false` for a `method: "GET"` handler. */
  refresh?: boolean
}

/** The `fail()` results of a handler's value `O`: the failures in its union, or any failure when it returns none (a `fail()` it throws). */
export type FailureOf<O> = [Extract<O, ActionFailure<any>>] extends [never]
  ? ActionFailure
  : Extract<O, ActionFailure<any>>

/** The serializer's type of a redirect has no brand, so it is told by its shape both ways: a value with more fields is the handler's own. */
type RedirectValue = Serialized<HamurRedirect>
type Unredirected<V> = V extends RedirectValue ? (RedirectValue extends V ? never : V) : V

/** `O` without the `redirect()` a handler returns: the call that gets one rejects. */
export type WithoutRedirect<O> = Unredirected<Exclude<O, HamurRedirect>>

/** What `state` holds for a handler's value `O`: the value of a call that succeeded, never a `fail()` or a `redirect()`. */
export type ActionValue<O> = WithoutRedirect<Exclude<O, ActionFailure<any>>>

const valueOf = <O>(value: unknown): ActionValue<O> => value as never

const failureOf = <O>(failure: ActionFailure): FailureOf<O> => failure as never

export interface ActionSnapshot<O> {
  state: ActionValue<O> | undefined
  /** True from a `run` until its function call and the refresh after it ended, and while calls wait behind it. */
  pending: boolean
  error: HamurError | undefined
  /** The last `fail()`; the next run clears it. */
  failure: FailureOf<O> | undefined
}

export interface ActionRunner<I, O> {
  run(...args: undefined extends I ? [input?: I] : [input: I]): Promise<O>
  /** `run` with `input`, listed in `pendingRuns` as `run` (`Form action={fn}`: the form's `FormData`, the handler the input is for); `started` hears that its turn came. */
  post(input: I, run: PendingRun, started?: () => void): Promise<O>
  /** The same object until something changed, so it can be a store snapshot. */
  get(): ActionSnapshot<O>
  subscribe(listener: () => void): () => void
  /** Back to `initial`: calls that started or wait are dropped, and their results never commit. */
  reset(): void
  /** Counts the `reset()`s; `adopt` takes the value it had when the call made elsewhere started. */
  epoch(): number
  /** Shows the result of a call made elsewhere (`runFunctionForm`) as `state`, `failure` or `error`, or with `{}` that one started, which clears the last two, unless `reset()` ran since `epoch`; `pending` and the queue are untouched. */
  adopt(result: RestoredResult<O>, epoch?: number): void
  /** `pending` is true while a call made elsewhere runs (`runFunctionForm`); the returned function ends the hold. Nothing is held when `reset()` ran since `epoch`, and a `reset()` ends every hold. */
  hold(epoch?: number): () => void
}

export interface ActionRunnerConfig<O> {
  /** Read on every call, so a component can hand in new callbacks without a new runner. */
  options(): ActionOptions<O>
  /** `navigator.refresh()` of the page on screen. */
  refresh(): Promise<void>
  /** The result of a no-JS post of this function (`restoredResult`), shown before any call. */
  restored?: RestoredResult<O>
  /** The app whose `pendingRuns` lists this runner's calls. */
  app?: object | null | undefined
  /** `useAction(fn, { instance })`. */
  instance?: string | number | undefined
}

export interface RestoredResult<O> {
  state?: O
  error?: HamurError
  failure?: ActionFailure
}

/**
 * The `{ id, instance?, value | failure | error }` of `payload.handlerState`, when it
 * is for the function `id` and `instance`.
 */
export function restoredResult<O>(
  state: unknown,
  id: string,
  instance?: string | number,
): RestoredResult<O> | undefined {
  if (typeof state !== "object" || state === null) return undefined
  const result = state as {
    id?: unknown
    instance?: unknown
    value?: O
    error?: unknown
    failure?: { status: number; data: unknown }
  }
  if (result.id !== id || result.instance !== (instance === undefined ? undefined : String(instance))) return undefined
  if ("error" in result) return { error: toHamurError(result.error) }
  if (result.failure) return { failure: fail(result.failure.status, result.failure.data) }
  return "value" in result ? { state: result.value as O } : undefined
}

/** Runs `fn` one call after another and keeps the last value, error and pending state. */
export function createActionRunner<I, O>(fn: Handler<I, O>, config: ActionRunnerConfig<O>): ActionRunner<I, O> {
  const { restored, app, instance } = config
  let snapshot: ActionSnapshot<O> = {
    state: restored && "state" in restored ? valueOf<O>(restored.state) : config.options().initial,
    pending: false,
    error: restored?.error,
    failure: restored?.failure && failureOf<O>(restored.failure),
  }
  const listeners = new Set<() => void>()
  let epoch = 0
  let waiting = 0
  let chain: Promise<unknown> = Promise.resolve()
  let controller = new AbortController()
  const running = new Set<() => void>()
  const holds = new Set<object>()

  const report = (result?: RestoredResult<O>) => {
    if (app) reportRun(app, fn.id, instance, result)
  }

  const set = (next: Partial<ActionSnapshot<O>>) => {
    snapshot = { ...snapshot, ...next }
    for (const listener of [...listeners]) listener()
  }

  const call = (callback: () => void) => {
    try {
      callback()
    } catch (error) {
      logClient("error", error)
    }
  }

  async function execute(
    mine: number,
    signal: AbortSignal,
    input: I,
    formData: FormData | undefined,
    started: (() => void) | undefined,
  ): Promise<O> {
    try {
      signal.throwIfAborted()
      started?.()
      if (snapshot.error || snapshot.failure) set({ error: undefined, failure: undefined })
      report()
      if (config.options().refresh ?? fn.method !== "GET") getFunctionPage()?.loadRefresh?.()
      let value: O
      try {
        const follow = formNavigation(formData)
        value = await (fn as unknown as (input: I, init: FollowInit) => Promise<O>)(input, {
          signal,
          ...(follow ? { follow } : {}),
        })
      } catch (raw) {
        if (mine !== epoch || isRedirect(raw)) throw raw
        const error = toHamurError(raw)
        set({ error })
        report({ error })
        call(() => config.options().onError?.(error))
        throw error
      }
      if (mine !== epoch) return value
      if (isActionFailure(value)) {
        set({ failure: failureOf<O>(value), error: undefined })
        report({ failure: value })
        return value
      }
      set({ state: valueOf<O>(value), error: undefined })
      report({ state: value })
      const { onSuccess, refresh = fn.method !== "GET" } = config.options()
      call(() => onSuccess?.(valueOf<O>(value)))
      if (refresh) await config.refresh().catch((error) => logClient("error", error))
      return value
    } finally {
      if (mine === epoch && --waiting === 0) set({ pending: holds.size > 0 })
    }
  }

  function start(input: I, run: PendingRun, started?: () => void): Promise<O> {
    const mine = epoch
    const { signal } = controller
    waiting++
    if (!snapshot.pending) set({ pending: true })
    const end = app ? startRun(app, run) : undefined
    if (end) running.add(end)
    const task = chain.then(() => execute(mine, signal, input, run.formData, started))
    chain = task.then(undefined, () => {})
    if (end)
      void chain.then(() => {
        running.delete(end)
        end()
      })
    return task
  }

  return {
    run: (...args) => start(args[0] as I, { fn, ...(instance === undefined ? {} : { instance }), input: args[0] }),
    post: start,
    get: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    reset() {
      epoch++
      waiting = 0
      controller.abort()
      controller = new AbortController()
      for (const end of running) end()
      running.clear()
      holds.clear()
      set({ state: config.options().initial, pending: false, error: undefined, failure: undefined })
      report({ state: config.options().initial })
    },
    epoch: () => epoch,
    hold(since) {
      if (since !== undefined && since !== epoch) return () => {}
      const token = {}
      holds.add(token)
      if (!snapshot.pending) set({ pending: true })
      return () => {
        if (!holds.delete(token) || waiting > 0 || holds.size > 0) return
        set({ pending: false })
      }
    },
    adopt(result, since) {
      if (since !== undefined && since !== epoch) return
      if (result.error) set({ error: result.error, failure: undefined })
      else if (result.failure) set({ failure: failureOf<O>(result.failure), error: undefined })
      else if ("state" in result) set({ state: valueOf<O>(result.state), error: undefined, failure: undefined })
      else if (snapshot.error || snapshot.failure) set({ error: undefined, failure: undefined })
    },
  }
}

const linked = new WeakMap<object, Map<string, Set<ActionRunner<any, any>>>>()
/** One runner per function and `instance`, whose posts run one after another; `refresh` and `options` are those of the running post. */
interface FormRunner {
  runner: ActionRunner<any, any>
  refresh: () => Promise<void>
  options: { refresh?: boolean } | undefined
  /** The posts that run or wait; the last one that ends removes the entry. */
  posts: number
}
const formRunners = new WeakMap<object, Map<string, FormRunner>>()

/** How many functions and instances of `app` have a linked runner, and how many a post that has not ended; for tests. */
export const keptRunners = (app: object) => ({
  linked: linked.get(app)?.size ?? 0,
  posting: formRunners.get(app)?.size ?? 0,
})

/** The `useAction` runners called below one `Form`; a post of that form lands in them and in no other. */
export interface FormOwner {
  link(id: string, runner: ActionRunner<any, any>, instance?: string | number): () => void
  runners(id: string, instance?: string | number): ActionRunner<any, any>[]
}

export function createFormOwner(): FormOwner {
  const byKey = new Map<string, Set<ActionRunner<any, any>>>()
  return {
    link(id, runner, instance) {
      const key = storeKey(id, instance)
      let runners = byKey.get(key)
      if (!runners) byKey.set(key, (runners = new Set()))
      runners.add(runner)
      return () => void runners.delete(runner)
    },
    runners: (id, instance) => [...(byKey.get(storeKey(id, instance)) ?? [])],
  }
}

/** What `runFunctionForm` needs from the `Form` it runs for: its owner of runners and where to report that it posts. */
export interface FunctionForm {
  readonly owner: FormOwner
  track(done: Promise<unknown>, action: string): void
}

/**
 * `runner` is a `useAction` outside any `Form` of the function `id`: it shows the results of the `Form
 * action={fn}` posts of that function and `instance` in this app that no `useAction` below the form claims. The returned function stops it.
 */
export function linkActionRunner(
  app: object,
  id: string,
  runner: ActionRunner<any, any>,
  instance?: string | number,
): () => void {
  let byKey = linked.get(app)
  if (!byKey) linked.set(app, (byKey = new Map()))
  const key = storeKey(id, instance)
  let runners = byKey.get(key)
  if (!runners) byKey.set(key, (runners = new Set()))
  runners.add(runner)
  return () => {
    runners.delete(runner)
    if (!runners.size && byKey.get(key) === runners) byKey.delete(key)
  }
}

/** What a `Form action={fn}` post came to: `true` a success, `"invalid"` a `fail()` or an error whose data holds `issues`, `false` any other end, a redirect included. */
export type FormOutcome = boolean | "invalid"

const hasIssues = (data: unknown): boolean =>
  typeof data === "object" &&
  data !== null &&
  Array.isArray((data as { issues?: unknown }).issues) &&
  (data as { issues: unknown[] }).issues.length > 0

/**
 * `Form action={fn}` with JavaScript. The form's fields go through the function stub, one post after another per
 * function and app, with the refresh of any call; `input` is `formToObject` of the fields. The value or the error lands in the runners of the `useAction(fn)` of `options.instance` called
 * below that form, else in the ones outside any form of this app, whose last error and failure the post clears as it starts; the runners are taken when the post starts, and a runner
 * that was reset or unlinked since does not get it. `options.refresh` is the form's `refresh`, read as `useAction` reads its own; it and `refresh` stay with this post while others wait. `form.track` hears the post for `useFormStatus`. Resolves `true`
 * after a success, `"invalid"` after a failure or an error with issues, `false` otherwise (a redirect included).
 */
export function runFunctionForm<I, O>(
  app: object,
  fn: Handler<I, O>,
  input: I,
  formData: FormData,
  refresh: () => Promise<void>,
  form?: FunctionForm,
  options?: { refresh?: boolean; instance?: string | number },
): Promise<FormOutcome> {
  const instance = options?.instance
  const key = storeKey(fn.id, instance)
  let byKey = formRunners.get(app)
  if (!byKey) formRunners.set(app, (byKey = new Map()))
  let entry = byKey.get(key)
  if (!entry) {
    const created: FormRunner = { refresh, options, posts: 0, runner: undefined as never }
    created.runner = createActionRunner(fn as never, {
      app,
      instance,
      options: () => created.options ?? {},
      refresh: () => created.refresh(),
    })
    byKey.set(key, (entry = created))
  }
  entry.posts++
  const own = form?.owner.runners(fn.id, instance) ?? []
  const targets = (own.length ? own : [...(linked.get(app)?.get(key) ?? [])]).map(
    (runner) => [runner, runner.epoch()] as const,
  )
  const publish = (result: RestoredResult<unknown>) => {
    for (const [runner, since] of targets) runner.adopt(result, since)
  }
  const releases = targets.map(([runner, since]) => runner.hold(since))
  const runner = entry.runner
  const done = (async () => {
    try {
      const value = await runner.post(
        input as never,
        { fn, ...(instance === undefined ? {} : { instance }), input, formData },
        () => {
          entry.refresh = refresh
          entry.options = options
          publish({})
        },
      )
      if (isActionFailure(value)) {
        publish({ failure: value })
        return hasIssues(value.data) ? "invalid" : false
      }
      publish({ state: value })
      return true
    } catch (raw) {
      if (isRedirect(raw)) return false
      const error = toHamurError(raw)
      publish({ error })
      return hasIssues(error.data) ? "invalid" : false
    } finally {
      if (--entry.posts === 0) byKey.delete(key)
      for (const release of releases) release()
    }
  })()
  form?.track(done, fn.url)
  return done
}
