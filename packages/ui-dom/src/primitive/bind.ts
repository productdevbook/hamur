import { dispatchClickWithModifiers, makeEventPreventable, realm } from '@hamur/ui-core'
import type { AnyInstance, BoundPart, PartHandle, SlotRecord } from '@hamur/ui-core'
import { afterAnimations } from '../popups/animations'

type Props = Record<string, unknown>

/**
 * Removes what `bindPart` added; `update` passes the part's new props. `dispatch` runs the slot's
 * handlers for an event whose user handler a renderer ran itself, after that handler skipped
 * them with `preventBaseUIHandler()` on the native event. `watching` is true once a `watchProps`
 * listener has registered: a renderer then calls `update` with a new props object after each
 * evaluation of the part, once the DOM is patched.
 */
export interface Unbind {
  (): void
  update(props: Props): void
  readonly watching: boolean
  dispatch(event: Event): void
}

const STARTING = 'data-starting-style'
const ENDING = 'data-ending-style'
const PRESS = ['click', 'keydown', 'keyup']
/**
 * Returned by a handler among the props: this part's handlers wait for the renderer's `dispatch`,
 * while the parts the event bubbles to still run theirs.
 */
export const DEFER_PART: unique symbol = Symbol('defer part')

/**
 * The event types whose user handler a pressable part (a slot with `press`) does not call while
 * its state is `disabled`, as `getButtonProps` did; its keyboard activation is skipped too.
 */
export const DISABLED_PRESS_TYPES: ReadonlySet<string> = new Set([
  'click',
  'keydown',
  'keyup',
  'mousedown',
  'pointerdown',
])
/**
 * A pressable part's state key, out of its public state, that holds its user handlers while its
 * `disabled` does not (an InfiniteScroll Trigger while its side loads, a Button while its click
 * action is pending). The registry symbol is the one `@hamur/ui-core` gives a Button.
 */
export const HELD: unique symbol = Symbol.for('hamur.held')
/** Whether a pressable part with this state calls no user handler of `type` (any, without one). */
export const isHeld = (state: unknown, type?: string): boolean =>
  (type === undefined || DISABLED_PRESS_TYPES.has(type)) &&
  Boolean(
    state && ((state as { [HELD]?: boolean })[HELD] ?? (state as { disabled?: unknown }).disabled),
  )
/** A pressable part's user handler of `type`: not called while `isHeld(state)`, for a press type. */
export function holdHandler<F extends (...args: any[]) => unknown>(
  handler: F,
  type: string,
  state: unknown,
): F {
  if (!DISABLED_PRESS_TYPES.has(type)) return handler
  return function (this: unknown, ...args: unknown[]) {
    if (!isHeld(state)) return handler.apply(this, args)
  } as F
}

const eventTypes = new WeakMap<SlotRecord, string[]>()
/** The event types a slot handles: its `on` entries, and a pressable slot's press types. */
export function slotEventTypes(slot: SlotRecord) {
  let types = eventTypes.get(slot)
  if (!types) {
    types = [...new Set([...Object.keys(slot.on), ...(slot.press.length ? PRESS : [])])]
    eventTypes.set(slot, types)
  }
  return types
}

/**
 * Whether a slot's `value` attribute is its element's default value, not its current one: the
 * primitive's `value` is the element's own (`fieldControl`'s `nativeValue`) and the root leaves it
 * unset (an uncontrolled Input). React renders it as `defaultValue`; a renderer that sets the
 * `value` property writes the attribute. A `value` the primitive formats (NumberField's) is live.
 */
export const isDefaultValue = (instance: AnyInstance) =>
  (instance.primitive.capabilities.fieldControl as { nativeValue?: string } | undefined)
    ?.nativeValue === 'value' && instance.options.value === undefined

export interface BindOptions {
  /**
   * Whether a part with `present` gets the enter and exit styles and waits for its exit; `false`
   * for a capability's part (a hidden input), which leaves at once.
   */
  presence?: boolean | undefined
  /**
   * Adds the part's listener for an event type and returns what removes it. A renderer whose own
   * handlers run after the element's (Svelte delegates them to the root) passes its own, so the
   * part's handlers run in the same order as the framework's.
   */
  listen?:
    | ((
        element: Element,
        type: string,
        listener: (event: Event) => void,
        capture?: boolean,
      ) => () => void)
    | undefined
  /**
   * Whether the part's element is another component's (a `render` that is a component): its
   * handlers for events on the element run before that component's, in the capture phase, as a
   * part's handlers run before those of the component it renders in React. `listen` is then
   * called twice per type, with `capture` true for the listener that handles the element's own
   * events and false for the one that handles its descendants'.
   */
  outer?: boolean | undefined
}

const prevented = (event: Event) =>
  (event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented

/**
 * Binds a rendered part to its element (01 · Target architecture, Binding), in the browser only:
 * the slot's `on` listeners and the `press` activation (a click, and Enter or Space on an element
 * that is not a native button, Space only on a link, neither on a key whose default a handler
 * prevented), each after the user's handler from `props` and skipped by its
 * `preventBaseUIHandler()` (rule 9); `live` attributes written on a change with no call back into
 * the framework; `bind` once, its cleanups in reverse on unbind; and presence with today's
 * `data-starting-style` and `data-ending-style`. A pressable part whose state is `disabled` calls
 * no user handler of `DISABLED_PRESS_TYPES` and is not activated by a key. On an asleep instance only the element's
 * listeners are added: the first event wakes it and is then handled, and the rest is built then.
 *
 * A renderer passes the user's handlers for the slot's event types here instead of to the
 * framework, so the order is the same in every framework.
 */
export function bindPart(
  instance: AnyInstance,
  slot: string,
  element: Element,
  props: Props = {},
  { presence = true, listen, outer = false }: BindOptions = {},
): Unbind {
  const handle = instance.part(slot as never, props)
  const release = handle.retain()
  const record = handle.slot
  const { press, on } = record
  const cleanups: (() => void)[] = []
  let current = props
  let stopLive: (() => void) | undefined
  const watchers = new Set<() => void>()
  let watching = false
  const context: BoundPart = {
    el: element,
    instance,
    slot,
    get api() {
      return instance.api
    },
    get state() {
      return instance.state
    },
    get options() {
      return instance.options
    },
    get props() {
      return current
    },
    watchProps(fn) {
      watching = true
      watchers.add(fn)
      return () => watchers.delete(fn)
    },
  }

  const disabled = () => isHeld(handle.evaluate(current).state)
  const listener = (event: Event) => {
    if (instance.destroyed) return
    instance.wake()
    makeEventPreventable(event)
    const held = press.length > 0 && DISABLED_PRESS_TYPES.has(event.type) && disabled()
    // The user's handler for the event type among the props (`onKeyDown` for `keydown`).
    let deferred = false
    for (const key in held ? {} : current) {
      const value = current[key]
      if (typeof value === 'function' && key.toLowerCase() === `on${event.type}`) {
        deferred = value(event) === DEFER_PART
        break
      }
    }
    if (!deferred && !prevented(event)) {
      run(event)
      // The part's own skip of its later handlers must not reach the component it renders in.
      if (outer) (event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented = false
    }
  }
  const run = (event: Event) => {
    instance.batch(() => {
      for (const handler of on[event.type] ?? []) {
        handler(event, context)
        if (prevented(event)) return
      }
      if (press.length && PRESS.includes(event.type)) {
        if (event.type === 'click') {
          for (const handler of press) {
            handler(context, event)
            if (prevented(event)) return
          }
        } else if (
          event.target === element &&
          element.tagName !== 'BUTTON' &&
          !(
            element.tagName === 'INPUT' &&
            ['button', 'submit', 'reset'].includes((element as HTMLInputElement).type)
          ) &&
          !disabled() &&
          !event.defaultPrevented
        ) {
          const { key, type } = event as KeyboardEvent
          // A link follows Enter itself, as `getButtonProps` left it.
          const link = element.tagName === 'A' && element.hasAttribute('href')
          if (key === 'Enter' ? type === 'keydown' && !link : key === ' ') {
            event.preventDefault()
            if (key === 'Enter' || type === 'keyup') {
              dispatchClickWithModifiers(element, event as KeyboardEvent)
            }
          }
        }
      }
    })
  }

  const add = (type: string, fn: (event: Event) => void, capture: boolean) => {
    if (listen) return listen(element, type, fn, capture)
    element.addEventListener(type, fn, capture)
    return () => element.removeEventListener(type, fn, capture)
  }
  const own = (event: Event) => {
    if (event.target === element) listener(event)
  }
  const descendants = (event: Event) => {
    if (event.target !== element) listener(event)
  }
  const removers = slotEventTypes(record).flatMap((type) =>
    outer ? [add(type, own, true), add(type, descendants, false)] : [add(type, listener, false)],
  )

  const writeLive = () => {
    const written: Record<string, string | undefined> = {}
    stopLive = instance.watch((tracker) => {
      const values = handle.live(current, tracker)
      for (const name in values) {
        const value = values[name]
        if (!(name in written) || written[name] !== value) {
          written[name] = value
          if (value === undefined) element.removeAttribute(name)
          else element.setAttribute(name, value)
        }
      }
    })
  }
  // Built once the instance is awake: `bind`, the `live` writes and presence.
  const cancelWake = instance.whenAwake(() => {
    if (record.liveNames.length) writeLive()
    if (presence && record.present.length && !record.instant)
      cleanups.push(bindPresence(handle, element))
    for (const bind of record.bind) {
      const cleanup = bind(element, context)
      if (cleanup) cleanups.push(cleanup)
    }
  })

  const unbind = (() => {
    realm.parts.delete(context)
    cancelWake()
    for (const remove of removers) remove()
    stopLive?.()
    const pending = cleanups.splice(0)
    while (pending.length) pending.pop()!()
    release()
  }) as Unbind
  unbind.dispatch = (event) => {
    if (!instance.destroyed) {
      ;(event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented = false
      run(event)
    }
  }
  Object.defineProperty(unbind, 'watching', { get: () => watching })
  realm.parts.set(context, unbind)
  unbind.update = (next) => {
    const changed = current !== next
    current = next
    if (changed && instance.awake) for (const fn of Array.from(watchers)) fn()
    if (record.liveNames.length && instance.awake) {
      stopLive?.()
      writeLive()
    }
  }
  return unbind
}

/** Enter and exit styles of a part that has `present`, with today's attributes. */
function bindPresence(handle: PartHandle, element: Element) {
  const view = element.ownerDocument.defaultView
  let frame: number | undefined
  let abort: AbortController | undefined
  const cancelFrame = () => {
    if (frame !== undefined) view?.cancelAnimationFrame(frame)
    frame = undefined
  }
  element.setAttribute(STARTING, '')
  frame = view?.requestAnimationFrame(() => {
    frame = undefined
    element.removeAttribute(STARTING)
  })
  const release = handle.bindPresence({
    exit() {
      cancelFrame()
      element.removeAttribute(STARTING)
      element.setAttribute(ENDING, '')
      abort = new AbortController()
      afterAnimations(element as HTMLElement, false, () => handle.exited(), abort.signal)
    },
    cancel() {
      abort?.abort()
      element.removeAttribute(ENDING)
    },
  })
  return () => {
    cancelFrame()
    abort?.abort()
    release()
    // A renderer that keeps the element (Angular) shows it again later: it must not carry the exit.
    element.removeAttribute(ENDING)
  }
}
