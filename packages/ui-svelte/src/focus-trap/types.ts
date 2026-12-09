import type {
  ChangeEventDetails,
  FocusTrapChangeReason,
  FocusTrapInteractionType,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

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

export type FocusTrapChangeEventDetails = ChangeEventDetails<FocusTrapChangeReason>

type FocusTrapInsideItem =
  | globalThis.Element
  | { current: globalThis.Element | null }
  | null
  | undefined

type FocusTrapFocusOption =
  | boolean
  | { current: HTMLElement | null }
  | ((interactionType: FocusTrapInteractionType) => boolean | HTMLElement | null | void)

export interface FocusTrapProps extends PartProps<FocusTrapState> {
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
   * portalled part): kept out of `inert` and in the Tab cycle after the region, in the given
   * order. A function is read at activation and at each Tab.
   */
  inside?: FocusTrapInsideItem[] | (() => FocusTrapInsideItem[]) | undefined
  /**
   * Determines the element to focus when the trap activates.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (the first descendant with an `autofocus`
   *   attribute, else the first tabbable element, else the region; the region after a touch).
   * - `{ current }`: Move focus to the ref element.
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
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, `keyboard`, or `''`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fallback to the
   *   default behavior, or `false`/`undefined` to do nothing.
   * @default true
   */
  finalFocus?: FocusTrapFocusOption | undefined
}

export type FocusTrapRootProps = FocusTrapProps
export type FocusTrapRootState = FocusTrapState

export interface FocusTrapBeforeGuardProps extends PartProps<unknown> {}
export interface FocusTrapAfterGuardProps extends PartProps<unknown> {}
