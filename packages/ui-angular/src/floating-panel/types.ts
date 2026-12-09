import type { ElementRef } from '@angular/core'
import type {
  ChangeEventDetails,
  FloatingPanelGeometryChangeReason,
  FloatingPanelPosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
import type { DialogChangeEventDetails, DialogRootActions, DialogStore } from '../dialog/types'

export type FloatingPanelGeometryChangeEventDetails =
  ChangeEventDetails<FloatingPanelGeometryChangeReason>
export type FloatingPanelStageChangeEventDetails =
  ChangeEventDetails<FloatingPanelStageChangeReason>

export interface FloatingPanelPositionChangeEvent {
  position: FloatingPanelPosition
  details: FloatingPanelGeometryChangeEventDetails
}

export interface FloatingPanelSizeChangeEvent {
  size: FloatingPanelSize
  details: FloatingPanelGeometryChangeEventDetails
}

export interface FloatingPanelStageChangeEvent {
  stage: FloatingPanelStage
  details: FloatingPanelStageChangeEventDetails
}

/** An element, an `ElementRef`, a `{ current }` object or `'viewport'`. */
export type FloatingPanelBoundaryInput =
  | 'viewport'
  | Element
  | ElementRef<Element>
  | { current: Element | null }
  | null
  | undefined

export interface FloatingPanelOpenChangeEvent {
  open: boolean
  details: DialogChangeEventDetails
}

export type FloatingPanelRootActions = DialogRootActions
export type FloatingPanelStore = DialogStore
