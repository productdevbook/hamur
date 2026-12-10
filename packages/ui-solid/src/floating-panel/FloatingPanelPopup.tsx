import { createComponent, onSettled, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FloatingPanelStage } from '@hamur/ui-core'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import { floatingPanelPrimitive } from '@hamur/ui-dom/floating-panel'
import type { FloatingPanelRuntime } from '@hamur/ui-dom/floating-panel'
import type { DialogPopupState } from '../dialog/context'
import type { PartProps } from '../internals/Element'
import { useRootInstance } from '../internals/primitive'
import { parts } from './FloatingPanelRoot'

/**
 * The panel: a non-modal dialog placed and sized in its boundary. It takes focus when it opens,
 * and the arrow keys move it (Alt and arrows resize it) while it is focused itself.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelPopup(props: FloatingPanelPopupProps): JSX.Element {
  const instance = useRootInstance(floatingPanelPrimitive, 'FloatingPanel')
  // The runtime measures the boundary when it is made, while the tree is built; a boundary element
  // is in the document once the tree has settled, which is when the controller is to connect.
  onSettled(() =>
    untrack(() => (awakeApi(instance) as FloatingPanelRuntime | undefined)?.controller.connect()),
  )
  return createComponent(parts.Popup, props as never)
}

export interface FloatingPanelPopupState {
  /**
   * Whether the floating panel is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: DialogPopupState['transitionStatus']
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

export interface FloatingPanelPopupProps extends PartProps<FloatingPanelPopupState> {
  /**
   * Determines the element to focus when the floating panel is opened.
   * By default, the Popup itself is focused.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on Dialog's default behavior (first tabbable element or popup).
   * - `{ current }` or an element: Move focus to that element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  initialFocus?: any
  /**
   * Determines the element to focus when the floating panel is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `{ current }` or an element: Move focus to that element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?: any
  onKeyDown?: ((event: KeyboardEvent) => void) | undefined
  onKeyUp?: ((event: KeyboardEvent) => void) | undefined
  [attribute: string]: any
}

export namespace FloatingPanelPopup {
  export type Props = FloatingPanelPopupProps
  export type State = FloatingPanelPopupState
}
