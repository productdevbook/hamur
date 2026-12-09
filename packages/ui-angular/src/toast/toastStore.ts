import { computed } from '@angular/core'
import type { Signal } from '@angular/core'
import { createToastSelectors } from '@hamur/ui-core'
import type { ToastState } from '@hamur/ui-core'
import type { ToastController } from '@hamur/ui-dom'
import type { ToastRuntime } from '@hamur/ui-dom/toast'
import type { Getter } from '../internals/effects'
import { derived, instanceOf } from '../internals/primitive'
import type { Root } from '../internals/primitive'
import type {
  ToastManagerAddOptions,
  ToastManagerPromiseOptions,
  ToastManagerUpdateOptions,
  ToastObject,
  StoredToast,
} from './types'

export type State = ToastState<StoredToast>

export const selectors = createToastSelectors<StoredToast>()

const KEYS = [
  'toasts',
  'toastMetadata',
  'hovering',
  'focused',
  'isWindowFocused',
  'timeout',
  'limit',
  'viewport',
  'prevFocusElement',
] as const

const pick = (source: Record<string, unknown>) =>
  Object.fromEntries(KEYS.map((key) => [key, source[key]])) as unknown as State

/**
 * The toast list as a store: a view over the provider's instance. Reads through `use` are signals
 * that change with the selected value.
 */
export class ToastStore {
  private readonly snapshot: Signal<State>

  constructor(private readonly root: Root) {
    const seen = derived(root, (instance, tracker) =>
      pick(instance.view(tracker).state as Record<string, unknown>),
    )
    this.snapshot = computed(() => seen().value)
  }

  private get runtime() {
    return instanceOf(this.root).api as unknown as ToastRuntime
  }

  private get host() {
    return (this.runtime.controller as unknown as { host: ToastHost }).host
  }

  get controller(): ToastController<StoredToast> {
    return this.runtime.controller as unknown as ToastController<StoredToast>
  }

  get state(): State {
    return pick(instanceOf(this.root).state as unknown as Record<string, unknown>)
  }

  subscribe = (listener: (state: State) => void) => {
    let first = true
    return instanceOf(this.root).watch((tracker) => {
      const state = pick(instanceOf(this.root).view(tracker).state as Record<string, unknown>)
      if (first) first = false
      else listener(state)
    })
  }

  setState(newState: State) {
    this.host.update(newState)
  }

  notifyAll() {
    this.host.update({ toasts: [...this.state.toasts] })
  }

  update(changes: Partial<State>) {
    this.host.update(changes)
  }

  set<Key extends keyof State>(key: Key, value: State[Key]) {
    this.host.set(key, value)
  }

  select<Key extends keyof typeof selectors>(
    key: Key,
    ...args: any[]
  ): ReturnType<(typeof selectors)[Key]> {
    return (selectors[key] as any)(this.state, ...args)
  }

  /** A computed selector. Extra arguments are getters, read when it evaluates. */
  use<Key extends keyof typeof selectors>(
    key: Key,
    ...args: Getter<unknown>[]
  ): Signal<ReturnType<(typeof selectors)[Key]>> {
    return computed(() => (selectors[key] as any)(this.snapshot(), ...args.map((arg) => arg())))
  }

  setViewport = (viewport: HTMLElement | null) => {
    this.set('viewport', viewport)
  }

  addToast = <Data extends object>(toast: ToastManagerAddOptions<Data>): string =>
    this.controller.addToast(toast as any)

  updateToast = <Data extends object>(
    id: string,
    updates:
      | ToastManagerUpdateOptions<Data>
      | ((prevToast: ToastObject<Data>) => ToastManagerUpdateOptions<Data>),
  ) => {
    this.controller.updateToast(id, updates as any)
  }

  closeToast = (toastId?: string) => {
    this.controller.closeToast(toastId)
  }

  promiseToast = <Value, Data extends object>(
    promiseValue: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, Data>,
  ): Promise<Value> => this.controller.promiseToast(promiseValue, options as any)
}

interface ToastHost {
  set(key: any, value: any): void
  update(changes: any): void
}
