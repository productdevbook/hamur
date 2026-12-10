import { createControllableState } from '../controllable-state'
import type { ControllableState, ReactiveCell } from '../controllable-state'
import { createChangeEventDetails } from '../events'
import type { ChangeDetails, ChangeSource, OptionDescriptor } from './options'
import type { Reactivity, Tracker } from './reactive'
import type { Field, Kit, Store } from './store'
import type { ChangeInit } from './types'

/** What a controlled key gets from its instance. */
export interface ControlledInit {
  readonly name: string
  readonly key: string
  readonly descriptor: OptionDescriptor
  /** The `x` and `defaultX` options. */
  readonly prop: Field
  readonly fallback: Field
  /** The instance's reads, its option fields and its state stores (`opt.action` adds two). */
  readonly core: {
    readonly read: Kit['read']
    readonly optionFields: Record<string, Field>
    readonly stores: Record<string, Pick<Store, 'view'>>
  }
  readonly reactivity: Reactivity
  readonly own: (cleanup: () => void) => void
  /** Reports a write of the internal value to the instance's `version`. */
  readonly wrote: () => void
  readonly awake: () => boolean
  readonly destroyed: () => boolean
}

export interface ControlledKey {
  /** The state key, as an evaluation reads it. */
  view(tracker: Tracker | undefined): unknown
  /** Writes the internal value (the `client` stage); nothing while controlled. */
  set(value: unknown): void
  /** Runs `onXChange(value, details)`, then writes unless canceled; the details if written. */
  change(
    value: unknown,
    init: ChangeInit<string, unknown>,
    source: ChangeSource,
    callback: ((value: unknown, details: ChangeDetails) => void) | undefined,
  ): ChangeDetails | undefined
  /** Runs the key's committed action (`opt.action(descriptor, 'committed')`); false when it has none. */
  commit?(value: unknown, details: object): boolean
}

/**
 * A controlled key (rule 1): the `x`, `defaultX` and `onXChange` triple on core's controllable
 * state, made on first read. Reached only through a descriptor built with `controlled: true`.
 */
export function controlledKey(init: ControlledInit): ControlledKey {
  const {
    name,
    key,
    descriptor,
    prop,
    fallback,
    core: { read },
    reactivity,
  } = init
  const orDefault = (value: unknown) =>
    value === undefined || (value === null && descriptor.nullDefault) ? descriptor.default : value
  const cells: ReactiveCell<unknown>[] = []
  let state: ControllableState<unknown> | undefined
  const controllable = () =>
    (state ??= createControllableState(
      {
        untrack: reactivity.untrack,
        schedule: reactivity.schedule,
        // An instance destroyed and kept again in the same task (StrictMode) is not disposed.
        onCleanup(cleanup) {
          if (process.env.NODE_ENV === 'production') return
          const own = () =>
            init.own(() => queueMicrotask(() => (init.destroyed() ? cleanup() : own())))
          own()
        },
        cell(initial) {
          const cell = reactivity.cell(initial)
          cells.push(cell as ReactiveCell<unknown>)
          return cell
        },
      },
      {
        controlled: () => read(prop, undefined),
        default: () => orDefault(read(fallback, undefined)),
        // The component's name, as upstream's warnings spell it (`toggle-group`: `ToggleGroup`).
        name:
          process.env.NODE_ENV === 'production'
            ? name
            : name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase()),
        state: key,
      },
    ))
  return {
    view(tracker) {
      if (!init.awake()) {
        return orDefault(prop.value ?? fallback.value)
      }
      const current = controllable()
      if (tracker) {
        read(prop, tracker)
        read(fallback, tracker)
        for (const cell of cells) tracker.read(cell)
      }
      return current.value
    },
    set(value) {
      controllable().set(value)
      init.wrote()
    },
    change(value, change, source, callback) {
      const details =
        change.shared ??
        (createChangeEventDetails(change.reason, change.event, change.trigger, {
          source,
          ...(change.details as object),
        }) as ChangeDetails)
      callback?.(value, details)
      if (!details.isCanceled) change.beforeWrite?.(details)
      if (!details.isCanceled) {
        controllable().set(value)
        init.wrote()
        return details
      }
    },
  }
}
