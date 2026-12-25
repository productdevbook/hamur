import type { ReactiveCell } from './controllable-state'
import { createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { registerActions } from './primitive/actionRegistry'
import { controlledKey } from './primitive/controlled'
import type { ControlledInit, ControlledKey } from './primitive/controlled'
import type { Field } from './primitive/store'
import type { ChangeDetails } from './primitive/options'
import type { Tracker } from './primitive/reactive'
import type { ChangeInit } from './primitive/types'

/** How a change made while a run is pending is ordered (decision 210, row 5). */
export type ActionOrder = 'queue' | 'replace' | 'block'

/** What an action receives: the details `on<Key>Change` received, with the run's signal. */
export type ActionDetails<D = ChangeEventDetails> = D & {
  /** Aborted when this run is superseded ('replace') or the instance is destroyed. */
  readonly signal: AbortSignal
}

/** An action prop: a plain function, sync or returning a promise. */
export type ChangeAction<T, D = ChangeEventDetails> = (
  value: T,
  details: ActionDetails<D>,
) => unknown

/** A key's action state, one cell: a run pending or waiting, the value it shows, the last failure. */
export interface ActionSnapshot<T> {
  readonly pending: boolean
  readonly value: T | undefined
  readonly error: unknown
}

const IDLE: ActionSnapshot<any> = { pending: false, value: undefined, error: undefined }

export interface ActionRunnerOptions<T> {
  readonly state: ReactiveCell<ActionSnapshot<T>>
  readonly batch: <R>(fn: () => R) => R
  readonly order: ActionOrder
  /** Writes the confirmed value (uncontrolled); a controlled key's write does nothing. */
  commit(value: T): void
  /** The action of the key now, `undefined` when the author gave none. */
  action(): ChangeAction<T, any> | undefined
  onError(): ((error: unknown, details: any) => void) | undefined
  /** Reports a change of the runner's state to the instance's `version`. */
  changed(): void
  /** Puts back what a failed run left written (a committed value the key already holds). */
  rollback?(): void
  /** Whether the action runs outside the action scope, so the app's updates inside it show at once. */
  readonly unscoped?: boolean
  /** Registers a cleanup with the instance. */
  own(cleanup: () => void): void
  destroyed(): boolean
}

export interface ActionRunner<T> {
  /** After `on<Key>Change`, not canceled: false when the key has no action, so the caller writes. */
  request(value: T, details: ChangeEventDetails, hold?: ChangeHold): boolean
  /** Aborts every run and shows the confirmed value again. */
  dispose(): void
}

interface Run<T> {
  readonly value: T
  readonly details: ChangeEventDetails
  readonly action: ChangeAction<T, any>
  readonly controller: AbortController
  readonly hold: ChangeHold
}

type ChangeHold = ChangeInit<string, unknown>['hold']

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  (typeof value === 'object' || typeof value === 'function') &&
  value !== null &&
  typeof (value as { then?: unknown }).then === 'function'

type Scope = (call: () => Promise<void> | undefined) => void

let scope: Scope | undefined

/**
 * The scope every action call runs in, but an unscoped runner's: React's renderer gives
 * `startTransition`, so the app's updates inside an action are Transition updates (decision 210,
 * row 18).
 */
export function setActionScope(fn: Scope | undefined) {
  scope = fn
}

const report = (error: unknown) =>
  typeof reportError === 'function' ? reportError(error) : console.error(error)

/**
 * The async action of one controlled key (decision 210, `log/async-actions.md` section 7): shows
 * the requested value while a run is pending, orders the runs, rolls back to the last confirmed
 * value on a failure and reports it. Made only for a key whose descriptor declares an action.
 */
export function createActionRunner<T>(options: ActionRunnerOptions<T>): ActionRunner<T> {
  const { batch, order, state } = options
  let running: Run<T> | undefined
  let waiting: Run<T> | undefined
  let owned = false

  const write = (next: Partial<ActionSnapshot<T>>) => {
    const current = state.get()
    if (Object.keys(next).every((key) => Object.is(current[key as 'value'], next[key as 'value'])))
      return
    batch(() => {
      state.set({ ...current, ...next })
      options.changed()
    })
  }
  const end = (error?: unknown) => {
    running = undefined
    waiting = undefined
    write({ pending: false, value: undefined, ...(error !== undefined && { error }) })
  }

  const succeed = (run: Run<T>) =>
    batch(() => {
      options.commit(run.value)
      const next = waiting
      running = undefined
      waiting = undefined
      if (next) start(next)
      else end()
    })

  const fail = (run: Run<T>, reason: unknown) => {
    const rollBack = () => {
      if (running !== run || run.controller.signal.aborted) return
      end(reason)
      options.rollback?.()
      const onError = options.onError()
      if (onError) onError(reason, run.details)
      else report(reason)
    }
    if (!run.hold?.(rollBack)) rollBack()
  }

  function start(run: Run<T>) {
    ;(run.details as { signal?: AbortSignal }).signal = run.controller.signal
    let pending: Promise<unknown> | undefined
    let failure: unknown
    let threw = false
    const call = () => {
      try {
        const result = run.action(run.value, run.details as ActionDetails)
        if (isThenable(result)) pending = Promise.resolve(result)
      } catch (reason) {
        threw = true
        failure = reason
        return undefined
      }
      // The scope's promise never rejects: the failure is the runner's, not the renderer's.
      return pending?.then(noop, noop)
    }
    if (scope && !options.unscoped) scope(call)
    else call()
    running = run
    if (threw) return fail(run, failure)
    if (!pending) return succeed(run)
    write({ pending: true, value: run.value })
    pending.then(
      () => {
        if (running === run && !run.controller.signal.aborted) succeed(run)
      },
      (reason: unknown) => {
        if (running === run && !run.controller.signal.aborted) fail(run, reason)
      },
    )
  }

  const dispose = () => {
    running?.controller.abort()
    if (running) end()
  }
  // An instance destroyed and kept again in the same task (StrictMode) keeps its runs.
  const own = () => {
    owned = true
    options.own(() =>
      queueMicrotask(() => {
        owned = false
        if (options.destroyed()) dispose()
        else own()
      }),
    )
  }

  return {
    request(value, details, hold) {
      const action = options.action()
      if (!action) return false
      if (!owned) own()
      const run: Run<T> = { value, details, action, controller: new AbortController(), hold }
      if (state.get().error !== undefined) write({ error: undefined })
      if (!running) {
        start(run)
      } else if (order === 'queue') {
        waiting = run
        write({ value })
      } else if (order === 'replace') {
        running.controller.abort()
        running = undefined
        start(run)
      }
      return true
    },
    dispose,
  }
}

function noop() {}

/**
 * A controlled key with an action (`opt.action`): the key's `on<Key>Change` runs first, then the
 * option `<key>ChangeAction` in a runner whose requested value the key shows while it is pending.
 * The state keys `pending` and `actionError` read the runner.
 */
export function actionKey(init: ControlledInit): ControlledKey {
  return new ActionKey(init, controlledKey(init), 'ChangeAction')
}

/**
 * A controlled key with a committed action (`opt.action(descriptor, 'committed')`): the key
 * changes as it does without one, and the option `<key>CommittedAction` runs when the value is
 * committed (`context.change` with `commit: true`). A failure writes the last confirmed value back.
 */
export function committedActionKey(init: ControlledInit): ControlledKey {
  return new ActionKey(init, controlledKey(init), 'CommittedAction')
}

// A class, not closures: a Switch without a run keeps one object and one plain field.
class ActionKey implements ControlledKey {
  readonly field: Field<ActionSnapshot<unknown>> = { value: IDLE }
  runner: ActionRunner<unknown> | undefined
  confirmed: unknown
  known = false
  readonly set: ControlledKey['set']

  constructor(
    readonly init: ControlledInit,
    readonly base: ControlledKey,
    readonly suffix: 'ChangeAction' | 'CommittedAction',
  ) {
    this.set = base.set
    init.core.stores.pending = new ActionStore(this, 'pending')
    init.core.stores.actionError = new ActionStore(this, 'error')
  }

  snapshot(tracker: Tracker | undefined) {
    return this.init.core.read(this.field, tracker)
  }

  view(tracker: Tracker | undefined) {
    const current = this.snapshot(tracker)
    return current.pending && this.suffix === 'ChangeAction'
      ? current.value
      : this.base.view(tracker)
  }

  change(...[value, change, source, callback]: Parameters<ControlledKey['change']>) {
    if (this.suffix === 'CommittedAction') {
      if (change.commit)
        return this.commit(value, change.shared as ChangeEventDetails) ? change.shared : undefined
      if (!this.known) this.remember(this.base.view(undefined))
      return this.base.change(value, change, source, callback)
    }
    const details =
      change.shared ??
      (createChangeEventDetails(change.reason, change.event, change.trigger, {
        source,
        ...(change.details as object),
      }) as ChangeDetails)
    callback?.(value, details)
    if (!details.isCanceled) change.beforeWrite?.(details)
    if (details.isCanceled) return undefined
    if (change.automatic || !this.request(value, details, change.hold)) this.base.set(value)
    return details
  }

  commit(value: unknown, details: ChangeEventDetails) {
    if (!this.known) this.remember(value)
    return this.request(value, details)
  }

  remember(value: unknown) {
    this.known = true
    this.confirmed = value
  }

  request(value: unknown, details: ChangeEventDetails, hold?: ChangeHold) {
    const { init, field } = this
    const option = () => init.core.optionFields[`${init.key}${this.suffix}`]?.value
    if (!this.runner && !option()) return false
    if (!this.runner) {
      const committed = this.suffix === 'CommittedAction'
      this.runner = createActionRunner<unknown>({
        state: {
          get: () => field.value,
          set(next) {
            field.value = next
            field.cell?.set(next)
          },
        },
        batch: init.reactivity.batch,
        order: 'queue',
        commit: committed ? (confirmed) => this.remember(confirmed) : this.base.set,
        rollback: committed ? () => this.base.set(this.confirmed) : undefined,
        action: option as () => ChangeAction<unknown> | undefined,
        onError: () =>
          init.core.optionFields.onActionError?.value as ((error: unknown) => void) | undefined,
        changed: init.wrote,
        own: init.own,
        destroyed: init.destroyed,
      })
    }
    return this.runner.request(value, details, hold)
  }
}

class ActionStore {
  constructor(
    readonly key: ActionKey,
    readonly name: 'pending' | 'error',
  ) {}

  view(tracker: Tracker | undefined) {
    return this.key.snapshot(tracker)[this.name]
  }
}

/** What a primitive's `api` gives an action that belongs to no controlled key. */
export interface StateActionContext {
  readonly options: object
  readonly instance: { readonly destroyed: boolean; batch<R>(fn: () => R): R }
  set(key: any, value: any): void
  own(cleanup: () => void): void
}

const stateRunners = new WeakMap<object, ActionRunner<any>>()

/**
 * The runner of an action that belongs to no controlled key (Button's click, Form's submit): its
 * snapshot is the primitive's state keys `pending` and `actionError`. One per instance.
 */
export function stateActionRunner<T>(
  context: StateActionContext,
  order: ActionOrder,
  action: () => ChangeAction<T, any> | undefined,
  unscoped?: boolean,
): ActionRunner<T> {
  let runner = stateRunners.get(context.instance)
  if (!runner) {
    let snapshot: ActionSnapshot<T> = IDLE
    runner = createActionRunner<T>({
      state: {
        get: () => snapshot,
        set(next) {
          snapshot = next
          context.set('pending', next.pending)
          context.set('actionError', next.error)
        },
      },
      batch: context.instance.batch,
      order,
      commit: noop,
      action,
      onError: () =>
        (context.options as { onActionError?: (error: unknown) => void }).onActionError,
      changed: noop,
      unscoped,
      own: context.own,
      destroyed: () => context.instance.destroyed,
    })
    stateRunners.set(context.instance, runner)
  }
  return runner
}

/** Makes the runners of the lazy actions (`opt.lazyAction`, Button, Form) available to the instances made from now on. */
export const enableActions = () =>
  registerActions({
    change: actionKey,
    committed: committedActionKey,
    state: stateActionRunner,
  })
