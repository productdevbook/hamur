'use client'
import type * as React from 'react'
import type { FocusTrapChangeReason, FocusTrapInteractionType } from '@hamur/ui-core'
import { focusTrapPrimitive, focusTrapTags } from '@hamur/ui-dom/focus-trap'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'
import type { BaseUIChangeEventDetails } from '../internals/createBaseUIEventDetails'

const parts = createParts(focusTrapPrimitive, focusTrapTags)
const Root = parts.Root as React.FC<FocusTrap.Props>

/**
 * Keeps keyboard focus inside its region while active: Tab and Shift+Tab wrap at the edges, Escape
 * asks to deactivate, and under `modal` the rest of the page is `inert`. Focus returns where it was
 * on deactivation. Renders a `<div>` element.
 *
 * Documentation: [Base UI Focus Trap](https://base-ui.com/react/components/focus-trap)
 */
export function FocusTrap(
  props: FocusTrap.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
): React.JSX.Element {
  return (
    <Root {...props}>
      <parts.BeforeGuard />
      {props.children}
      <parts.AfterGuard />
    </Root>
  )
}

type FocusTrapInsideItem = Element | React.RefObject<Element | null> | null | undefined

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

export interface FocusTrapProps extends BaseUIComponentProps<'div', FocusTrapState> {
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
    | ((active: boolean, eventDetails: FocusTrap.ChangeEventDetails) => void)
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
  initialFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((interactionType: FocusTrapInteractionType) => boolean | HTMLElement | null | void)
    | undefined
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
  finalFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((interactionType: FocusTrapInteractionType) => boolean | HTMLElement | null | void)
    | undefined
}

export type FocusTrapChangeEventDetails = BaseUIChangeEventDetails<FocusTrapChangeReason>

export namespace FocusTrap {
  export type Props = FocusTrapProps
  export type State = FocusTrapState
  export type ChangeEventDetails = FocusTrapChangeEventDetails
}
