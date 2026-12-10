/** A value the framework tracks: reading `get()` in a tracked scope subscribes to `set()`. */
export interface ReactiveCell<T> {
  get(): T
  set(value: T): void
}

/**
 * What core needs from a framework, implemented once per adapter in its internals. Created in the
 * component's setup (the constructor, the script, the component function), which is the lifetime
 * `onCleanup` ends with.
 */
export interface ReactiveHost {
  /** Runs `fn` without tracking what it reads. */
  untrack<T>(fn: () => T): T
  /** Runs `fn` once, when the component that created the host is destroyed. */
  onCleanup(fn: () => void): void
  /** Runs `fn` once, after the framework applied the current update (React's effect timing). */
  schedule(fn: () => void): void
  /** A tracked value holding `initial`, written with `set()`. */
  cell<T>(initial: T): ReactiveCell<T>
}

export interface ControllableStateOptions<T> {
  /** The prop. Defined when the state is controlled; read tracked by `value`. */
  controlled: () => T | undefined
  /**
   * The default when uncontrolled, and the fallback if a controlled value later becomes
   * `undefined`. Read once, when the state is first used; in development read again with each
   * `value` to warn when it changes.
   */
  default: () => T
  /** The component name displayed in warnings. */
  name: string
  /** The name of the state variable displayed in warnings. */
  state?: string | undefined
}

export interface ControllableState<T> {
  /** The prop while controlled, the internal value otherwise. Tracks both. */
  readonly value: T
  /** Whether the prop was defined when the state was first used. Never changes after that. */
  readonly isControlled: boolean
  /** Sets the internal value; does nothing while controlled (a controlled change is reported). */
  set(next: T): void
}

const UNSET: unique symbol = Symbol('unset')

/**
 * Controlled and uncontrolled state as upstream's `useControlled` (`@hamur/ui-utils`): controlled
 * when the prop is defined the first time the state is used, the internal value otherwise. In
 * development, warns with upstream's text when the prop switches between defined and `undefined`
 * or an uncontrolled default changes.
 *
 * The mode and the default are taken on first use rather than at creation: an Angular input is
 * not bound yet while its directive is constructed. Every other adapter uses the state during
 * setup, which is upstream's first render.
 */
export function createControllableState<T>(
  host: ReactiveHost,
  options: ControllableStateOptions<T>,
): ControllableState<T> {
  const { controlled, name, state = 'value' } = options
  // The internal value; `UNSET` until `set()` writes it, so the default is read only when needed.
  const cell = host.cell<T | typeof UNSET>(UNSET)
  let isControlled: boolean | undefined
  let initialDefault: T | typeof UNSET = UNSET
  let disposed = false

  // Development only: the last default seen and whether it differs from the initial one.
  let lastDefault: unknown = UNSET
  let defaultChanged = false
  const scheduled = new Set<string>()

  if (process.env.NODE_ENV !== 'production') {
    host.onCleanup(() => {
      disposed = true
    })
  }

  const decide = (current: T | undefined) => {
    isControlled ??= current !== undefined
    return isControlled
  }

  const readDefault = () => {
    if (initialDefault === UNSET) {
      initialDefault = host.untrack(options.default)
    }
    return initialDefault
  }

  // Warns after the update, as upstream warns from an effect, if the condition still holds then.
  const warnAfterUpdate = (message: string, holds: () => boolean) => {
    if (disposed || scheduled.has(message)) {
      return
    }
    scheduled.add(message)
    host.schedule(() => {
      scheduled.delete(message)
      if (!disposed && host.untrack(holds)) {
        error(message)
      }
    })
  }

  const checkInDevelopment = (current: T | undefined, controlledMode: boolean) => {
    if (controlledMode !== (current !== undefined)) {
      warnAfterUpdate(
        controlledSwitchMessage(name, state, controlledMode),
        () => (controlled() !== undefined) !== controlledMode,
      )
    }

    if (!controlledMode) {
      const initial = readDefault()
      // Read tracked, so a change of the default reaches this check.
      const next = options.default()
      if (!Object.is(next, lastDefault)) {
        lastDefault = next
        defaultChanged = serializeToDevModeString(initial) !== serializeToDevModeString(next)
      }
      if (defaultChanged) {
        warnAfterUpdate(
          `A component is changing the default ${state} state of an uncontrolled ${name} after being initialized. ` +
            `To suppress this warning opt to use a controlled ${name}.`,
          () => defaultChanged,
        )
      }
    }
  }

  return {
    get value() {
      const current = controlled()
      const own = cell.get()
      const controlledMode = decide(current)
      if (process.env.NODE_ENV !== 'production') {
        checkInDevelopment(current, controlledMode)
      }
      // Keep the initial mode, but use the internal value (the initial default unless set) if a
      // controlled value disappears.
      if (controlledMode && current !== undefined) {
        return current
      }
      return own === UNSET ? readDefault() : own
    },
    get isControlled() {
      return decide(host.untrack(controlled))
    },
    set(next) {
      if (!decide(host.untrack(controlled))) {
        cell.set(next)
      }
    },
  }
}

function controlledSwitchMessage(name: string, state: string, wasControlled: boolean) {
  return [
    `A component is changing the ${
      wasControlled ? '' : 'un'
    }controlled ${state} state of ${name} to be ${wasControlled ? 'un' : ''}controlled.`,
    'Elements should not switch from uncontrolled to controlled (or vice versa).',
    `Decide between using a controlled or uncontrolled ${name} ` +
      'element for the lifetime of the component.',
    "The nature of the state is determined during the first render. It's considered controlled if the value is not `undefined`.",
    'More info: https://fb.me/react-controlled-components',
  ].join('\n')
}

/**
 * Logs `createControllableState`'s switch warning once, for a prop that a primitive's slot holds
 * outside a controllable state (Transfer List's Filter `value`).
 */
export function warnControlledSwitch(name: string, state: string, wasControlled: boolean) {
  error(controlledSwitchMessage(name, state, wasControlled))
}

const loggedMessages = new Set<string>()

// Upstream's `error` from `@hamur/ui-utils/error`: each message once, prefixed.
function error(message: string) {
  const output = `Base UI: ${message}`
  if (!loggedMessages.has(output)) {
    loggedMessages.add(output)
    console.error(output)
  }
}

function serializeToDevModeString(input: unknown) {
  let nextId = 0
  const seen = new WeakMap<object, number>()

  try {
    const result = JSON.stringify(input, function replacer(key, value) {
      if (key === '_owner' && this != null && typeof this === 'object' && '$$typeof' in this) {
        return undefined
      }

      // A Vue vnode, as upstream skips a React element's `_owner`: what it renders, without the
      // element and component instance Vue sets on it once mounted.
      // oxlint-disable-next-line no-underscore-dangle -- Vue's own flag
      if (value !== null && typeof value === 'object' && value.__v_isVNode === true) {
        return { type: value.type, props: value.props, children: value.children }
      }

      if (typeof value === 'bigint') {
        return `__bigint__:${value}`
      }

      if (value !== null && typeof value === 'object') {
        const id = seen.get(value)
        if (id !== undefined) {
          return `__object__:${id}`
        }

        seen.set(value, nextId)
        nextId += 1
      }

      return value
    })

    return result ?? `__top__:${typeof input}`
  } catch {
    return '__unserializable__'
  }
}
