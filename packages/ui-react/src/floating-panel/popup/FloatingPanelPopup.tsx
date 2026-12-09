'use client'
import type * as React from 'react'
import type { FloatingPanelStage } from '@hamur/ui-core'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import type { DialogPopup } from '../../dialog/popup/DialogPopup'
import type { BaseUIComponentProps } from '../../internals/types'
import { popupParts } from '../../internals/primitive-popup'

const parts = popupParts(floatingPanelPrimitive, floatingPanelTags, 'FloatingPanel')

/**
 * The panel: a non-modal dialog placed and sized in its boundary. It takes focus when it opens,
 * and the arrow keys move it (Alt and arrows resize it) while it is focused itself.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelPopup = parts.Popup as unknown as React.ForwardRefExoticComponent<
  Omit<FloatingPanelPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface FloatingPanelPopupState {
  /**
   * Whether the floating panel is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: DialogPopup.State['transitionStatus']
  /**
   * Whether the floating panel is nested within a parent dialog.
   */
  nested: boolean
  /**
   * Whether the floating panel has nested dialogs open.
   */
  nestedDialogOpen: boolean
  /**
   * The stage.
   */
  stage: FloatingPanelStage
  /**
   * Whether the panel is being dragged.
   */
  dragging: boolean
  /**
   * Whether the panel is being resized.
   */
  resizing: boolean
  /**
   * Whether the panel is in front of every other open panel in the document.
   */
  topmost: boolean
}

export interface FloatingPanelPopupProps extends BaseUIComponentProps<
  'div',
  FloatingPanelPopupState
> {
  /**
   * Determines the element to focus when the floating panel is opened.
   * By default, the Popup itself is focused.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on Dialog's default behavior (first tabbable element or popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  initialFocus?: DialogPopup.Props['initialFocus']
  /**
   * Determines the element to focus when the floating panel is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?: DialogPopup.Props['finalFocus']
}

export namespace FloatingPanelPopup {
  export type Props = FloatingPanelPopupProps
  export type State = FloatingPanelPopupState
}
