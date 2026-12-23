import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as Slider from './index.parts'
export type { SliderRootProps } from './SliderRoot'
export type { SliderLabelProps, SliderLabelState } from './SliderLabel'
export type { SliderValueProps, SliderValueState } from './SliderValue'
export type { SliderControlProps, SliderControlState } from './SliderControl'
export type { SliderTrackProps, SliderTrackState } from './SliderTrack'
export type { SliderThumbProps, SliderThumbState } from './SliderThumb'
export type { SliderIndicatorProps, SliderIndicatorState } from './SliderIndicator'
export type {
  SliderRootChangeEventCustomProperties,
  SliderRootChangeEventDetails,
  SliderRootChangeEventReason,
  SliderRootCommitEventDetails,
  SliderRootCommitEventReason,
  SliderRootState,
  ThumbMetadata,
} from './context'

export * as SliderRootDataAttributes from './SliderRootDataAttributes'
export * as SliderRootCssVariables from './SliderRootCssVars'
export * as SliderControlDataAttributes from './SliderControlDataAttributes'
export * as SliderTrackDataAttributes from './SliderTrackDataAttributes'
export * as SliderThumbDataAttributes from './SliderThumbDataAttributes'
export * as SliderIndicatorDataAttributes from './SliderIndicatorDataAttributes'
export * as SliderValueDataAttributes from './SliderValueDataAttributes'
