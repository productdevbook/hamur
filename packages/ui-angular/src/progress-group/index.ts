import { ProgressGroupItem, ProgressGroupItemLabel, ProgressGroupItemValue } from './item'
import {
  ProgressGroupIndicator,
  ProgressGroupLabel,
  ProgressGroupRoot,
  ProgressGroupTrack,
  ProgressGroupValue,
} from './parts'

export {
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupRoot,
  ProgressGroupTrack,
  ProgressGroupValue,
}
export type {
  ProgressGroupIndicatorState,
  ProgressGroupLabelState,
  ProgressGroupRootState,
  ProgressGroupTrackState,
  ProgressGroupValueState,
} from './parts'
export type {
  ProgressGroupItemLabelState,
  ProgressGroupItemState,
  ProgressGroupItemValueState,
} from './item'

/** Every part of the meter group, for `imports: [ProgressGroup]`. */
export const ProgressGroup = [
  ProgressGroupRoot,
  ProgressGroupLabel,
  ProgressGroupValue,
  ProgressGroupTrack,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
] as const
