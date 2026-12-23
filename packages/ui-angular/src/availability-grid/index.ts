import type { ChangeEventDetails, AvailabilityRange } from '@hamur/ui-core'
import type { AvailabilityGridChangeReason } from '@hamur/ui-dom/availability-grid'

export {
  AvailabilityGrid,
  AvailabilityGridRoot,
  AvailabilityGridCaption,
  AvailabilityGridGrid,
  AvailabilityGridGridHeader,
  AvailabilityGridGridBody,
  AvailabilityGridGridRow,
  AvailabilityGridDayHeader,
  AvailabilityGridTimeHeader,
  AvailabilityGridCell,
  AvailabilityGridActiveCell,
  AvailabilityGridLegend,
  AvailabilityGridLegendItem,
} from './parts'
export type {
  AvailabilityGridRootState,
  AvailabilityGridCaptionState,
  AvailabilityGridGridState,
  AvailabilityGridGridHeaderState,
  AvailabilityGridGridBodyState,
  AvailabilityGridGridRowState,
  AvailabilityGridDayHeaderState,
  AvailabilityGridTimeHeaderState,
  AvailabilityGridCellState,
  AvailabilityGridActiveCellState,
  AvailabilityGridLegendState,
  AvailabilityGridLegendItemState,
} from './parts'
export {
  addAvailabilityRanges,
  getAvailabilityFormValue,
  isAvailabilityDay,
  isSameAvailability,
  normalizeAvailabilityRanges,
  removeAvailabilityRanges,
} from '@hamur/ui-core'
export type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridDay,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityGridRow as AvailabilityGridRowData,
  AvailabilityLegendLevel,
  AvailabilityPaint,
  AvailabilityPaintMode,
  AvailabilityRange,
  AvailabilityResponse,
  AvailabilityTouchMode,
} from '@hamur/ui-core'
export type AvailabilityGridRootChangeEventReason = AvailabilityGridChangeReason
export type AvailabilityGridRootChangeEventDetails =
  ChangeEventDetails<AvailabilityGridRootChangeEventReason>

/** `valueChange`: once per paint, header toggle, key change and form reset. */
export interface AvailabilityGridValueChangeEvent {
  value: AvailabilityRange[]
  details: AvailabilityGridRootChangeEventDetails
}
