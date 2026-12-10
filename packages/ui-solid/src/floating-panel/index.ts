export * as FloatingPanel from './index.parts'

export type * from './FloatingPanelRoot'
export type * from './FloatingPanelPopup'
export type * from './FloatingPanelDragHandle'
export type * from './FloatingPanelResizeHandle'
export type * from './FloatingPanelMaximize'
export type * from './FloatingPanelMinimize'
export type * from './FloatingPanelBody'
export type {
  DialogTriggerProps as FloatingPanelTriggerProps,
  DialogPortalProps as FloatingPanelPortalProps,
  DialogTitleProps as FloatingPanelTitleProps,
  DialogDescriptionProps as FloatingPanelDescriptionProps,
  DialogCloseProps as FloatingPanelCloseProps,
  DialogCloseState as FloatingPanelCloseState,
  DialogTriggerState as FloatingPanelTriggerState,
} from '../dialog'
export type {
  FloatingPanelGeometryChangeReason,
  FloatingPanelLabels,
  FloatingPanelPosition,
  FloatingPanelResizeHandlePosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
export { FloatingPanelHandle, createFloatingPanelHandle } from './handle'

export * as FloatingPanelPopupDataAttributes from './FloatingPanelPopupDataAttributes'
export * as FloatingPanelPopupCssVars from './FloatingPanelPopupCssVars'
export * as FloatingPanelDragHandleDataAttributes from './FloatingPanelDragHandleDataAttributes'
export * as FloatingPanelResizeHandleDataAttributes from './FloatingPanelResizeHandleDataAttributes'
export * as FloatingPanelMaximizeDataAttributes from './FloatingPanelMaximizeDataAttributes'
export * as FloatingPanelMinimizeDataAttributes from './FloatingPanelMinimizeDataAttributes'
export { DEFAULT_FLOATING_PANEL_LABELS } from '@hamur/ui-core'
