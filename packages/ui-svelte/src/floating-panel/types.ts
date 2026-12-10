import type { Snippet } from 'svelte'
import type {
  FloatingPanelGeometryChangeReason,
  FloatingPanelLabels,
  FloatingPanelPosition,
  FloatingPanelResizeHandlePosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
import type { FloatingPanelChangeEventDetails } from '@hamur/ui-dom'
import type { FloatingPanelHandle } from '@hamur/ui-dom/floating-panel'
import type { DialogChangeEventDetails } from '../dialog/types'
import type { PartProps } from '../internals/primitive.svelte'

export type {
  DialogCloseProps as FloatingPanelCloseProps,
  DialogDescriptionProps as FloatingPanelDescriptionProps,
  DialogPortalProps as FloatingPanelPortalProps,
  DialogTitleProps as FloatingPanelTitleProps,
  DialogTriggerProps as FloatingPanelTriggerProps,
  DialogTriggerState as FloatingPanelTriggerState,
} from '../dialog/types'

export interface FloatingPanelRootActions {
  unmount: () => void
  close: () => void
}

export type FloatingPanelRootChangeEventDetails = DialogChangeEventDetails
export type FloatingPanelRootGeometryChangeEventDetails =
  FloatingPanelChangeEventDetails<FloatingPanelGeometryChangeReason>
export type FloatingPanelRootStageChangeEventDetails =
  FloatingPanelChangeEventDetails<FloatingPanelStageChangeReason>

export interface FloatingPanelRootProps<Payload = unknown> {
  /** Whether the floating panel is open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /**
   * Whether the floating panel is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the floating panel is opened or closed. An Escape whose target is
   * outside the Popup is not handled and not reported.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: FloatingPanelRootChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the panel opens or closes. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** Receives `{ unmount, close }` to control the floating panel imperatively. */
  actionsRef?: { current: FloatingPanelRootActions | null } | undefined
  /** Connects the Root to detached triggers created with `FloatingPanel.createHandle()`. */
  handle?: FloatingPanelHandle<Payload> | undefined
  /** The id of the trigger that opened the floating panel. Controlled. */
  triggerId?: string | null | undefined
  /** The id of the trigger that opens the floating panel initially. */
  defaultTriggerId?: string | null | undefined
  /**
   * The top-left corner of the `normal` stage in CSS px from the boundary's top-left corner.
   * Without `position` and `defaultPosition` the panel is centred in its boundary.
   */
  position?: FloatingPanelPosition | undefined
  /** The initial position, when uncontrolled. */
  defaultPosition?: FloatingPanelPosition | undefined
  /** Event handler called when the position changes. */
  onPositionChange?:
    | ((
        position: FloatingPanelPosition,
        eventDetails: FloatingPanelRootGeometryChangeEventDetails,
      ) => void)
    | undefined
  /** Event handler called when a drag or a key that moved the panel ends. */
  onPositionCommitted?:
    | ((
        position: FloatingPanelPosition,
        eventDetails: FloatingPanelRootGeometryChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The border box of the `normal` stage in CSS px. Without `size` and `defaultSize` the panel
   * takes its content's size until the first resize.
   */
  size?: FloatingPanelSize | undefined
  /** The initial size, when uncontrolled. */
  defaultSize?: FloatingPanelSize | undefined
  /** Event handler called when the size changes. */
  onSizeChange?:
    | ((size: FloatingPanelSize, eventDetails: FloatingPanelRootGeometryChangeEventDetails) => void)
    | undefined
  /** Event handler called when a resize or a key that resized the panel ends. */
  onSizeCommitted?:
    | ((size: FloatingPanelSize, eventDetails: FloatingPanelRootGeometryChangeEventDetails) => void)
    | undefined
  /** The stage: `normal`, `maximized` (the boundary's whole box) or `minimized` (the Body hidden). */
  stage?: FloatingPanelStage | undefined
  /**
   * The initial stage, when uncontrolled.
   * @default 'normal'
   */
  defaultStage?: FloatingPanelStage | undefined
  /** Event handler called when the stage changes. */
  onStageChange?:
    | ((stage: FloatingPanelStage, eventDetails: FloatingPanelRootStageChangeEventDetails) => void)
    | undefined
  /**
   * The smallest size a resize reaches, in CSS px. The boundary wins over it.
   * @default { width: 120, height: 100 }
   */
  minSize?: FloatingPanelSize | undefined
  /** The largest size a resize reaches, in CSS px. A `maxSize` below `minSize` is raised to it. */
  maxSize?: FloatingPanelSize | undefined
  /**
   * The box the panel stays inside: the viewport, or an element that is the Popup's containing
   * block (render the Portal into it and give it `position: relative`).
   * @default 'viewport'
   */
  boundary?: 'viewport' | Element | { current: Element | null } | null | undefined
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
  /** The toggles' `aria-label`s when their content has no text, over the English defaults. */
  labels?: Partial<FloatingPanelLabels> | undefined
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface FloatingPanelPopupState {
  /** Whether the floating panel is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the floating panel is nested within a parent dialog. */
  nested: boolean
  /** Whether the floating panel has nested dialogs open. */
  nestedDialogOpen: boolean
  /** The stage. */
  stage: FloatingPanelStage
  /** Whether the panel is being dragged. */
  dragging: boolean
  /** Whether the panel is being resized. */
  resizing: boolean
  /** Whether the panel is in front of every other open panel in the document. */
  topmost: boolean
}

export interface FloatingPanelPopupProps extends PartProps<FloatingPanelPopupState> {
  /**
   * The element to focus when the floating panel opens. By default, the Popup itself is focused.
   */
  initialFocus?: any
  /** The element to focus when the floating panel closes. */
  finalFocus?: any
}

export interface FloatingPanelBodyState {
  /** The stage. */
  stage: FloatingPanelStage
}

export interface FloatingPanelBodyProps extends PartProps<FloatingPanelBodyState> {}

export interface FloatingPanelDragHandleState {
  /** Whether the panel is being dragged. */
  dragging: boolean
  /** Whether the handle starts no drag: `draggable` is false or the panel is maximized. */
  disabled: boolean
}

export interface FloatingPanelDragHandleProps extends PartProps<FloatingPanelDragHandleState> {}

export interface FloatingPanelResizeHandleState {
  /** The edge or corner the handle resizes from, physical. */
  position: FloatingPanelResizeHandlePosition
  /** Whether this handle is resizing the panel. */
  resizing: boolean
  /** Whether the handle starts no resize: `resizable` is false or the stage is not `normal`. */
  disabled: boolean
}

export interface FloatingPanelResizeHandleProps extends PartProps<FloatingPanelResizeHandleState> {
  /** The edge or corner the handle resizes from, physical. */
  position: FloatingPanelResizeHandlePosition
}

export interface FloatingPanelToggleState {
  /** Whether the toggle's stage is the current one. */
  pressed: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface FloatingPanelToggleProps extends PartProps<FloatingPanelToggleState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface FloatingPanelMaximizeState extends FloatingPanelToggleState {}
export interface FloatingPanelMaximizeProps extends FloatingPanelToggleProps {}
export interface FloatingPanelMinimizeState extends FloatingPanelToggleState {}
export interface FloatingPanelMinimizeProps extends FloatingPanelToggleProps {}
