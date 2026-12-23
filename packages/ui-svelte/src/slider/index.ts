import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as Slider from './parts/index.parts'
export type {
  SliderRootProps,
  SliderRootState,
  SliderRootChangeEventDetails,
  SliderRootChangeEventReason,
  SliderRootChangeEventCustomProperties,
  SliderRootCommitEventDetails,
  SliderRootCommitEventReason,
  SliderLabelProps,
  SliderLabelState,
  SliderValueProps,
  SliderValueState,
  SliderControlProps,
  SliderControlState,
  SliderTrackProps,
  SliderTrackState,
  SliderThumbProps,
  SliderThumbState,
  SliderIndicatorProps,
  SliderIndicatorState,
  ThumbMetadata,
} from './types'

export * as SliderRootDataAttributes from './SliderRootDataAttributes'
export * as SliderRootCssVariables from './SliderRootCssVars'
export * as SliderControlDataAttributes from './SliderControlDataAttributes'
export * as SliderTrackDataAttributes from './SliderTrackDataAttributes'
export * as SliderThumbDataAttributes from './SliderThumbDataAttributes'
export * as SliderIndicatorDataAttributes from './SliderIndicatorDataAttributes'
export * as SliderValueDataAttributes from './SliderValueDataAttributes'
