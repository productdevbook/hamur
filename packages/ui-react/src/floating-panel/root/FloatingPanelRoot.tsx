'use client'
import type * as React from 'react'
import type {
  FloatingPanelGeometryChangeReason,
  FloatingPanelLabels,
  FloatingPanelPosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { DialogRoot } from '../../dialog/root/DialogRoot'
import { popupParts } from '../../internals/primitive-popup'
import type { PayloadChildRenderFunction } from '../../internals/primitive-popup'
import type { FloatingPanelHandle } from '../handle'

/**
 * Groups all parts of the floating panel: a non-modal dialog the user moves, resizes, maximizes
 * and minimizes.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelRoot = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
).Root as <Payload = unknown>(props: FloatingPanelRoot.Props<Payload>) => React.JSX.Element

export interface FloatingPanelRootState {}

export interface FloatingPanelRootProps<Payload = unknown> {
  /**
   * Whether the floating panel is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the floating panel is initially open.
   *
   * To render a controlled floating panel, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the floating panel is opened or closed. An Escape whose target is
   * outside the Popup is not handled and not reported.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: FloatingPanelRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the floating panel is opened or
   * closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the floating panel after an externally controlled closing animation finishes.
   * - `close`: Closes the floating panel imperatively when called.
   */
  actionsRef?: React.RefObject<FloatingPanelRoot.Actions | null> | undefined
  /**
   * A handle to associate the floating panel with a trigger.
   * Can be created with the FloatingPanel.createHandle() method.
   */
  handle?: FloatingPanelHandle<Payload> | undefined
  /**
   * The content of the floating panel.
   * This can be a regular React node or a render function that receives the `payload` of the active trigger.
   */
  children?: React.ReactNode | PayloadChildRenderFunction<Payload>
  /**
   * ID of the trigger that the floating panel is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled floating panel.
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the floating panel is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open floating panel.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * The top-left corner of the `normal` stage in CSS px from the boundary's top-left corner.
   * Without `position` and `defaultPosition` the panel is centred in its boundary.
   */
  position?: FloatingPanelPosition | undefined
  /**
   * The initial position, when uncontrolled.
   */
  defaultPosition?: FloatingPanelPosition | undefined
  /**
   * Event handler called when the position changes.
   */
  onPositionChange?:
    | ((
        position: FloatingPanelPosition,
        eventDetails: FloatingPanelRoot.GeometryChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Event handler called when a drag or a key that moved the panel ends.
   */
  onPositionCommitted?:
    | ((
        position: FloatingPanelPosition,
        eventDetails: FloatingPanelRoot.GeometryChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The border box of the `normal` stage in CSS px. Without `size` and `defaultSize` the panel
   * takes its content's size until the first resize.
   */
  size?: FloatingPanelSize | undefined
  /**
   * The initial size, when uncontrolled.
   */
  defaultSize?: FloatingPanelSize | undefined
  /**
   * Event handler called when the size changes.
   */
  onSizeChange?:
    | ((
        size: FloatingPanelSize,
        eventDetails: FloatingPanelRoot.GeometryChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Event handler called when a resize or a key that resized the panel ends.
   */
  onSizeCommitted?:
    | ((
        size: FloatingPanelSize,
        eventDetails: FloatingPanelRoot.GeometryChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The stage: `normal`, `maximized` (the boundary's whole box) or `minimized` (the Body hidden).
   */
  stage?: FloatingPanelStage | undefined
  /**
   * The initial stage, when uncontrolled.
   * @default 'normal'
   */
  defaultStage?: FloatingPanelStage | undefined
  /**
   * Event handler called when the stage changes.
   */
  onStageChange?:
    | ((stage: FloatingPanelStage, eventDetails: FloatingPanelRoot.StageChangeEventDetails) => void)
    | undefined
  /**
   * The smallest size a resize reaches, in CSS px. The boundary wins over it.
   * @default { width: 120, height: 100 }
   */
  minSize?: FloatingPanelSize | undefined
  /**
   * The largest size a resize reaches, in CSS px. A `maxSize` below `minSize` is raised to it.
   */
  maxSize?: FloatingPanelSize | undefined
  /**
   * The box the panel stays inside: the viewport, or an element that is the Popup's containing
   * block (render the Portal into it and give it `position: relative`).
   * @default 'viewport'
   */
  boundary?: 'viewport' | Element | React.RefObject<Element | null> | undefined
  /**
   * Whether the panel moves with the DragHandle and the arrow keys.
   * @default true
   */
  draggable?: boolean | undefined
  /**
   * Whether the panel resizes with the ResizeHandles and Alt with the arrow keys.
   * @default true
   */
  resizable?: boolean | undefined
  /**
   * CSS px per arrow key.
   * @default 1
   */
  step?: number | undefined
  /**
   * CSS px per arrow key with Shift.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * The toggles' `aria-label`s when their content has no text, over the English defaults.
   */
  labels?: Partial<FloatingPanelLabels> | undefined
}

export type FloatingPanelRootActions = DialogRoot.Actions

export type FloatingPanelRootChangeEventReason = Exclude<
  DialogRoot.ChangeEventReason,
  'outside-press' | 'focus-out'
>

export type FloatingPanelRootChangeEventDetails =
  BaseUIChangeEventDetails<FloatingPanelRootChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }

export type FloatingPanelRootGeometryChangeEventDetails =
  BaseUIChangeEventDetails<FloatingPanelGeometryChangeReason>

export type FloatingPanelRootStageChangeEventDetails =
  BaseUIChangeEventDetails<FloatingPanelStageChangeReason>

export namespace FloatingPanelRoot {
  export type State = FloatingPanelRootState
  export type Props<Payload = unknown> = FloatingPanelRootProps<Payload>
  export type Actions = FloatingPanelRootActions
  export type ChangeEventReason = FloatingPanelRootChangeEventReason
  export type ChangeEventDetails = FloatingPanelRootChangeEventDetails
  export type GeometryChangeEventDetails = FloatingPanelRootGeometryChangeEventDetails
  export type StageChangeEventDetails = FloatingPanelRootStageChangeEventDetails
}
