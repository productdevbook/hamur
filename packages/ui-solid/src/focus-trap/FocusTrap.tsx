import { createComponent, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FocusTrapChangeEventDetails as CoreFocusTrapChangeEventDetails } from '@hamur/ui-core'
import type { FocusTrapInteractionType } from '@hamur/ui-core'
import { focusTrapPrimitive, focusTrapTags } from '@hamur/ui-dom/focus-trap'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import type { RefObject } from '../internals/refs'

const parts = createParts(focusTrapPrimitive, focusTrapTags)

/**
 * Keeps keyboard focus inside its region while active: Tab and Shift+Tab wrap at the edges, Escape
 * asks to deactivate, and under `modal` the rest of the page is `inert`. Focus returns where it was
 * on deactivation. Renders a `<div>` element.
 *
 * Documentation: [Base UI Focus Trap](https://base-ui.com/react/components/focus-trap)
 */
export function FocusTrap(props: FocusTrapProps): JSX.Element {
  return createComponent(
    parts.Root,
    merge(props, {
      children: (state: FocusTrapState) => [
        createComponent(parts.BeforeGuard, {}),
        // `children` is read once: JSX makes its nodes when the prop is read, and a second read
        // makes them again under other hydration keys.
        createMemo(() => {
          const children = props.children
          return typeof children === 'function'
            ? (children as (state: FocusTrapState) => JSX.Element)(state)
            : children
        }),
        createComponent(parts.AfterGuard, {}),
      ],
    }) as never,
  )
}

type FocusTrapInsideItem = Element | RefObject<Element> | null | undefined

type FocusTrapFocusOption =
  | boolean
  | RefObject<HTMLElement>
  | ((interactionType: FocusTrapInteractionType) => boolean | HTMLElement | null | void)

export interface FocusTrapState {
  /**
   * Whether the trap is active.
   */
  active: boolean
  /**
   * Whether the rest of the page is inert while the trap is active.
   */
  modal: boolean
}

export interface FocusTrapProps
  extends
    PartProps<FocusTrapState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the trap is active. To render an uncontrolled trap, use `defaultActive` instead.
   */
  active?: boolean | undefined
  /**
   * Whether the trap is initially active. To render a controlled trap, use `active` instead.
   * @default true
   */
  defaultActive?: boolean | undefined
  /**
   * Event handler called when the trap asks to deactivate: on Escape, with reason `escape-key`.
   * Call `eventDetails.cancel()` to stay active; `eventDetails.allowPropagation()` lets the
   * Escape reach the next layer.
   */
  onActiveChange?:
    | ((active: boolean, eventDetails: FocusTrapChangeEventDetails) => void)
    | undefined
  /**
   * Whether the rest of the page is `inert` while the trap is active.
   * With `false`, only Tab is contained: the outside stays usable by pointer, and a screen
   * reader's reading cursor is not contained.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Elements that belong to the trap though they are outside its element (a toolbar button, a
   * portalled part): kept out of `inert` and in the Tab cycle after the region, in the given order.
   * A function is read at activation and at each Tab.
   */
  inside?: FocusTrapInsideItem[] | (() => FocusTrapInsideItem[]) | undefined
  /**
   * Determines the element to focus when the trap activates.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (the first descendant with an `autofocus`
   *   attribute, else the first tabbable element, else the region; the region after a touch).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, `keyboard`, or `''`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fallback to the
   *   default behavior, or `false`/`undefined` to do nothing.
   * @default true
   */
  initialFocus?: FocusTrapFocusOption | undefined
  /**
   * Determines the element to focus when the trap deactivates.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (the element focused at activation).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, `keyboard`, or `''`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fallback to the
   *   default behavior, or `false`/`undefined` to do nothing.
   * @default true
   */
  finalFocus?: FocusTrapFocusOption | undefined
}

export type FocusTrapChangeEventDetails = CoreFocusTrapChangeEventDetails

export namespace FocusTrap {
  export type Props = FocusTrapProps
  export type State = FocusTrapState
  export type ChangeEventDetails = FocusTrapChangeEventDetails
}
