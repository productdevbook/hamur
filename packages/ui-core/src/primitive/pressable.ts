import { dispatchClickWithModifiers } from '../events'
import { warnOnButtonMismatch } from './button-mismatch'
import type { Behavior, SlotDef } from './types'

/**
 * A pressable part's state key, out of its public state, that holds its user handlers while its
 * `disabled` does not (an InfiniteScroll Trigger while its side loads, a Button while its click
 * action is pending).
 */
export const HELD: unique symbol = Symbol('held')

export interface PressableConfig<St = any, Op = any> {
  /** The slot that is the button. Defaults to `root`. */
  readonly slot?: string | undefined
  /** Whether the button ignores user interaction; `props` are the slot's. */
  readonly disabled: (state: St, options: Op, props: any) => boolean
  /** Whether the element is a native `<button>`. */
  readonly native: (options: Op, props: any) => boolean
  /** Whether the button stays focusable while disabled. Defaults to never. */
  readonly focusableWhenDisabled?: ((options: Op, props: any) => boolean) | undefined
  /**
   * Whether the button is an item of a composite root (a Toolbar, a ToggleGroup), as
   * `getButtonProps` with `composite`: the root owns the tab stop, a native button keeps
   * `aria-disabled`, and Space presses on key down. Defaults to never.
   */
  readonly composite?: ((state: St) => boolean) | undefined
  /**
   * In a composite whose roving focus is a primitive's (`rovingFocusItem`), whether the button
   * holds its tab stop: `tabindex` `0`, else `-1`. Without it the renderer writes the tab stop.
   */
  readonly tabStop?: ((state: St) => boolean | undefined) | undefined
  /**
   * Whether a press is ignored but the button stays focusable and enabled to assistive
   * technology as `aria-disabled`: a click action is pending. Defaults to never.
   */
  readonly busy?: ((state: St) => boolean) | undefined
}

const never = () => false
const isSpace = (event: KeyboardEvent, el: Element) => event.key === ' ' && event.target === el
// Two pressables on one element (a Toolbar.Button rendering a Toggle) press it once per key.
const pressed = new WeakSet<Event>()

/**
 * An element acting as a button (rule 6), as `getButtonProps` and `getFocusableWhenDisabledProps`
 * did: `type` or `role`, the tab stop, `disabled` or `aria-disabled`, and the slot's `press`, which
 * makes it a pressable part: `bindPart` activates it with Enter and Space where it is not a native
 * button, and calls none of the author's press handlers while `disabled` holds. A disabled press
 * and pointer down have their default prevented, and a focusable disabled button keeps every key
 * but Tab. In a composite (`composite`), Space presses on key down and its key up is prevented. In
 * development, the slot's `bind` logs once per mount when the element does not match `native`
 * (`warnOnButtonMismatch`).
 */
export function pressable<St = any, Op = any>(config: PressableConfig<St, Op>): Behavior {
  const { disabled, native } = config
  const focusable = config.focusableWhenDisabled ?? never
  const composite = config.composite ?? never
  const busy = config.busy ?? never
  // A native button rendered as another element (a Switch) leaves Space to that element's own press.
  const presses = (el: Element, options: Op, props: any) =>
    !native(options, props) || el.tagName === 'BUTTON'
  const button: SlotDef = {
    attrs: {
      type: (_, options, props) => (native(options, props) ? 'button' : undefined),
      role: (_, options, props) => (native(options, props) ? undefined : 'button'),
      tabindex: (state, options, props) => {
        if (composite(state)) {
          const stop = config.tabStop?.(state)
          return stop === undefined ? undefined : stop ? '0' : '-1'
        }
        return !native(options, props) &&
          !focusable(options, props) &&
          disabled(state, options, props)
          ? '-1'
          : '0'
      },
      disabled: (state, options, props) =>
        native(options, props) && !focusable(options, props) && disabled(state, options, props)
          ? ''
          : undefined,
      'aria-disabled': (state, options, props) => {
        if (busy(state)) return 'true'
        const value = disabled(state, options, props)
        if (native(options, props)) {
          return focusable(options, props) || composite(state) ? String(value) : undefined
        }
        return value ? 'true' : undefined
      },
    },
    on: {
      pointerdown(event, { state, options, props }) {
        if (disabled(state, options, props)) event.preventDefault()
      },
      keydown(event, { el, state, options, props }) {
        if (disabled(state, options, props)) {
          if (event.key !== 'Tab' && focusable(options, props)) event.preventDefault()
        } else if (composite(state) && isSpace(event, el) && presses(el, options, props)) {
          event.preventDefault()
          if (!pressed.has(event)) {
            pressed.add(event)
            dispatchClickWithModifiers(el, event)
          }
        }
      },
      keyup(event, { el, state, options, props }) {
        if (
          !disabled(state, options, props) &&
          composite(state) &&
          isSpace(event, el) &&
          presses(el, options, props)
        ) {
          event.preventDefault()
        }
      },
    },
    press({ state, options, props }, event) {
      if (disabled(state, options, props) || busy(state)) event.preventDefault()
    },
    bind:
      process.env.NODE_ENV !== 'production'
        ? (el, { options, props }) => warnOnButtonMismatch(el, native(options, props))
        : undefined,
  }
  return { name: 'pressable', slots: { [config.slot ?? 'root']: button } }
}
