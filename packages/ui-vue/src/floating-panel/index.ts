import type { FloatingPanelResizeHandlePosition, FloatingPanelStage } from '@hamur/ui-core'
import {
  FloatingPanelHandle as DomFloatingPanelHandle,
  createFloatingPanelHandle as createDomFloatingPanelHandle,
  floatingPanelPrimitive,
  floatingPanelTags,
} from '@hamur/ui-dom/floating-panel'
import type { FloatingPanelChangeEventDetails } from '@hamur/ui-dom/floating-panel'
import type {
  FloatingPanelGeometryChangeReason,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
import type { DialogChangeEventDetails } from '../dialog'
import { useBaseUiId } from '../internals'
import { labelledLife } from '../labelledLife'
import { modelChange } from '../primitive'
import type { PartLife } from '../primitive'
import { popupParts } from '../primitive-popup'
import type { PopupParts } from '../primitive-popup'
import { resolveElementTarget } from '../useRender'

export type {
  FloatingPanelGeometryChangeReason,
  FloatingPanelLabels,
  FloatingPanelPosition,
  FloatingPanelResizeHandlePosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
export { DEFAULT_FLOATING_PANEL_LABELS } from '@hamur/ui-core'

export type FloatingPanelRootChangeEventDetails = DialogChangeEventDetails
export type FloatingPanelRootGeometryChangeEventDetails =
  FloatingPanelChangeEventDetails<FloatingPanelGeometryChangeReason>
export type FloatingPanelRootStageChangeEventDetails =
  FloatingPanelChangeEventDetails<FloatingPanelStageChangeReason>

export interface FloatingPanelPopupState {
  /** Whether the floating panel is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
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

export interface FloatingPanelDragHandleState {
  /** Whether the panel is being dragged. */
  dragging: boolean
  /** Whether the handle starts no drag: `draggable` is false or the panel is maximized. */
  disabled: boolean
}

export interface FloatingPanelResizeHandleState {
  /** The edge or corner the handle resizes from, physical. */
  position: FloatingPanelResizeHandlePosition
  /** Whether this handle is resizing the panel. */
  resizing: boolean
  /** Whether the handle starts no resize: `resizable` is false or the stage is not `normal`. */
  disabled: boolean
}

export interface FloatingPanelToggleState {
  /** Whether the toggle's stage is the current one. */
  pressed: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export type FloatingPanelMaximizeState = FloatingPanelToggleState
export type FloatingPanelMinimizeState = FloatingPanelToggleState

export interface FloatingPanelBodyState {
  /** The stage. */
  stage: FloatingPanelStage
}

export const FloatingPanelPopupDataAttributes = {
  /** Present when the floating panel is open. */
  open: 'data-open',
  /** Present when the floating panel is closed. */
  closed: 'data-closed',
  /** Present when the floating panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the floating panel is animating out. */
  endingStyle: 'data-ending-style',
  /** Present when the floating panel is nested within a dialog. */
  nested: 'data-nested',
  /** Present when the floating panel has open dialogs nested within it. */
  nestedDialogOpen: 'data-nested-dialog-open',
  /** Present while the panel is being dragged. */
  dragging: 'data-dragging',
  /** Present while the panel is being resized. */
  resizing: 'data-resizing',
  /** Present while the panel is maximized. */
  maximized: 'data-maximized',
  /** Present while the panel is minimized. */
  minimized: 'data-minimized',
  /** Present when the panel is in front of every other open panel in the document. */
  topmost: 'data-topmost',
} as const

export const FloatingPanelPopupCssVars = {
  /** The rendered left edge in px from the boundary. */
  x: '--panel-x',
  /** The rendered top edge in px from the boundary. */
  y: '--panel-y',
  /** The rendered width in px, once measured or set. */
  width: '--panel-width',
  /** The rendered height in px, once set; absent while minimized. */
  height: '--panel-height',
  /** The panel's place in the document's stack of open panels, 0 at the back. */
  index: '--panel-index',
} as const

export const FloatingPanelDragHandleDataAttributes = {
  /** Present while the panel is being dragged. */
  dragging: 'data-dragging',
  /** Present when `draggable` is false or the panel is maximized. */
  disabled: 'data-disabled',
} as const

export const FloatingPanelResizeHandleDataAttributes = {
  /** The edge or corner the handle resizes from. */
  position: 'data-position',
  /** Present while this handle is resizing the panel. */
  resizing: 'data-resizing',
  /** Present when `resizable` is false or the stage is not `normal`. */
  disabled: 'data-disabled',
} as const

export const FloatingPanelMaximizeDataAttributes = {
  /** Present while the panel is maximized. */
  pressed: 'data-pressed',
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const

export const FloatingPanelMinimizeDataAttributes = {
  /** Present while the panel is minimized. */
  pressed: 'data-pressed',
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const

/**
 * Controls a FloatingPanel imperatively and associates detached `FloatingPanel.Trigger`
 * components with a `FloatingPanel.Root`. Create one with `FloatingPanel.createHandle()` and pass
 * it to the `handle` prop of the root and of any triggers rendered outside of it.
 */
export const FloatingPanelHandle = DomFloatingPanelHandle
export type FloatingPanelHandle<Payload = unknown> = DomFloatingPanelHandle<Payload>

export function createFloatingPanelHandle<Payload = unknown>() {
  return createDomFloatingPanelHandle<Payload>()
}

/** An element boundary a Vue ref or a component instance names, read when the controller measures. */
const boundaries = new WeakMap<object, { readonly current: Element | null }>()
const boundaryOf = (value: unknown) => {
  if (value === 'viewport' || value == null || value instanceof Element) return value
  let lazy = boundaries.get(value as object)
  if (!lazy) {
    lazy = {
      get current() {
        return resolveElementTarget<Element | null>(value)
      },
    }
    boundaries.set(value as object, lazy)
  }
  return lazy
}

/** A toggle's key, its name from the author's attributes and its text, and its element as `rootRef`. */
const toggleLife =
  (kind: 'maximize' | 'minimize'): PartLife =>
  (instance, props, attrs, element, expose) => {
    const key = useBaseUiId().value
    const rootRef: { current: Element | null } = { current: null }
    expose?.({ rootRef })
    const named = labelledLife({ slot: kind })(instance, props, attrs, element, expose)!
    return {
      ...named,
      props: new Proxy(named.props!, {
        get: (target, name, receiver) =>
          name === 'partKey' ? key : Reflect.get(target, name, receiver),
      }),
      ref: (current) => void (rootRef.current = current ?? null),
    }
  }

type Parts = PopupParts<typeof floatingPanelPrimitive, typeof floatingPanelTags>

const parts = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
  {},
  {
    root: (props, attrs) => {
      const onPositionChange = modelChange(props, attrs, 'position')
      const onSizeChange = modelChange(props, attrs, 'size')
      const onStageChange = modelChange(props, attrs, 'stage')
      return () => ({
        onPositionChange,
        onSizeChange,
        onStageChange,
        boundary: boundaryOf(props.boundary),
      })
    },
    lives: { maximize: toggleLife('maximize'), minimize: toggleLife('minimize') },
  },
) as unknown as Parts

/**
 * Groups all parts of the floating panel: a non-modal dialog the user moves, resizes, maximizes
 * and minimizes. Doesn't render its own HTML element.
 */
export const FloatingPanelRoot: Parts['Root'] = parts.Root
/** A button that opens the floating panel. Renders a `<button>` element. */
export const FloatingPanelTrigger: Parts['Trigger'] = parts.Trigger
/** A portal element that moves the popup to a different part of the DOM. */
export const FloatingPanelPortal: Parts['Portal'] = parts.Portal
/** A heading that labels the floating panel. Renders an `<h2>` element. */
export const FloatingPanelTitle: Parts['Title'] = parts.Title
/** A paragraph with additional information about the floating panel. Renders a `<p>` element. */
export const FloatingPanelDescription: Parts['Description'] = parts.Description
/** A button that closes the floating panel. Renders a `<button>` element. */
export const FloatingPanelClose: Parts['Close'] = parts.Close

/**
 * The panel: a non-modal dialog placed and sized in its boundary. It takes focus when it opens,
 * and the arrow keys move it (Alt and arrows resize it) while it is focused itself.
 * Renders a `<div>` element.
 */
export const FloatingPanelPopup: Parts['Popup'] = parts.Popup

/**
 * The area that moves the panel with a pointer, usually its title bar. A double-click on it
 * toggles the maximized stage. Renders a `<div>` element.
 */
export const FloatingPanelDragHandle: Parts['DragHandle'] = parts.DragHandle

/**
 * An edge or a corner that resizes the panel with a pointer, the opposite side anchored. Hidden
 * from assistive technology: Alt with the arrow keys resizes the focused Popup.
 * Renders a `<div>` element.
 */
export const FloatingPanelResizeHandle: Parts['ResizeHandle'] = parts.ResizeHandle

/**
 * A toggle button for the maximized stage, pressed while the panel is maximized. Named by its
 * text, or by `labels.maximize` ("Maximize") when it has none. Renders a `<button>` element.
 */
export const FloatingPanelMaximize: Parts['Maximize'] = parts.Maximize

/**
 * A toggle button for the minimized stage, pressed while the panel is minimized. Named by its
 * text, or by `labels.minimize` ("Minimize") when it has none. Renders a `<button>` element.
 */
export const FloatingPanelMinimize: Parts['Minimize'] = parts.Minimize

/** The panel's content, hidden while the panel is minimized. Renders a `<div>` element. */
export const FloatingPanelBody: Parts['Body'] = parts.Body

export const FloatingPanel: {
  Root: Parts['Root']
  Trigger: Parts['Trigger']
  Portal: Parts['Portal']
  Popup: Parts['Popup']
  Title: Parts['Title']
  Description: Parts['Description']
  DragHandle: Parts['DragHandle']
  ResizeHandle: Parts['ResizeHandle']
  Maximize: Parts['Maximize']
  Minimize: Parts['Minimize']
  Body: Parts['Body']
  Close: Parts['Close']
  Handle: typeof FloatingPanelHandle
  createHandle: typeof createFloatingPanelHandle
} = {
  Root: FloatingPanelRoot,
  Trigger: FloatingPanelTrigger,
  Portal: FloatingPanelPortal,
  Popup: FloatingPanelPopup,
  Title: FloatingPanelTitle,
  Description: FloatingPanelDescription,
  DragHandle: FloatingPanelDragHandle,
  ResizeHandle: FloatingPanelResizeHandle,
  Maximize: FloatingPanelMaximize,
  Minimize: FloatingPanelMinimize,
  Body: FloatingPanelBody,
  Close: FloatingPanelClose,
  Handle: FloatingPanelHandle,
  createHandle: createFloatingPanelHandle,
}
