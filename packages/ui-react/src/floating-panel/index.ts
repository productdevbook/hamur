export * as FloatingPanel from './index.parts'

export type * from './root/FloatingPanelRoot'
export type * from './trigger/FloatingPanelTrigger'
export type * from './portal/FloatingPanelPortal'
export type * from './popup/FloatingPanelPopup'
export type * from './title/FloatingPanelTitle'
export type * from './description/FloatingPanelDescription'
export type * from './drag-handle/FloatingPanelDragHandle'
export type * from './resize-handle/FloatingPanelResizeHandle'
export type * from './maximize/FloatingPanelMaximize'
export type * from './minimize/FloatingPanelMinimize'
export type * from './body/FloatingPanelBody'
export type * from './close/FloatingPanelClose'
export type {
  FloatingPanelGeometryChangeReason,
  FloatingPanelLabels,
  FloatingPanelPosition,
  FloatingPanelResizeHandlePosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'

export * as FloatingPanelPopupDataAttributes from './popup/FloatingPanelPopupDataAttributes'
export * as FloatingPanelPopupCssVars from './popup/FloatingPanelPopupCssVars'
export * as FloatingPanelDragHandleDataAttributes from './drag-handle/FloatingPanelDragHandleDataAttributes'
export * as FloatingPanelResizeHandleDataAttributes from './resize-handle/FloatingPanelResizeHandleDataAttributes'
export * as FloatingPanelMaximizeDataAttributes from './maximize/FloatingPanelMaximizeDataAttributes'
export * as FloatingPanelMinimizeDataAttributes from './minimize/FloatingPanelMinimizeDataAttributes'
export { DEFAULT_FLOATING_PANEL_LABELS } from '@hamur/ui-core'
