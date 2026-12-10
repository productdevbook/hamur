import type {
  ColorPickerChangeEventDetails,
  ColorPickerChangeReason,
  ColorPickerLabels,
  WorkingColor,
} from '@hamur/ui-core'
import { ColorPickerChannelInput } from './ColorPickerChannelInput'
import {
  ColorPickerClose,
  ColorPickerPopup,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerTrigger,
} from './ColorPickerPopupParts'
import { ColorPickerSwatch } from './ColorPickerSwatch'
import { ColorPickerArea, ColorPickerAreaThumb } from './area'
import { ColorPickerChannelSlider, ColorPickerChannelSliderThumb } from './channel-slider'
import { ColorPickerInput } from './input'
import { ColorPickerEyeDropper, ColorPickerRoot, ColorPickerValue } from './parts'
import { ColorPickerWheel, ColorPickerWheelThumb } from './wheel'

export {
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelInput,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerClose,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerPopup,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerRoot,
  ColorPickerSwatch,
  ColorPickerTrigger,
  ColorPickerValue,
  ColorPickerWheel,
  ColorPickerWheelThumb,
}
export type { ColorPickerAreaState, ColorPickerAreaThumbState } from './area'
export type {
  ColorPickerChannelSliderState,
  ColorPickerChannelSliderThumbState,
} from './channel-slider'
export type { ColorPickerInputState } from './input'
export type {
  ColorPickerEyeDropperState,
  ColorPickerRootState,
  ColorPickerValueState,
} from './parts'
export type { ColorPickerWheelState, ColorPickerWheelThumbState } from './wheel'
export type { ColorPickerLabels }

export type ColorPickerRootChangeEventReason = ColorPickerChangeReason
/** `details.color` is the working color after the change, `details.channel` the channel that changed. */
export type ColorPickerRootChangeEventDetails = ColorPickerChangeEventDetails
export type ColorPickerRootCommitEventReason = ColorPickerChangeReason
export interface ColorPickerRootCommitEventDetails {
  reason: ColorPickerRootCommitEventReason
  event: Event
  /** The working color. */
  color: WorkingColor | null
}

/** `valueChange`: the color in `format`, `null` for none. */
export interface ColorPickerValueChangeEvent {
  value: string | null
  details: ColorPickerRootChangeEventDetails
}

/** `valueCommitted`: the color at the end of an interaction. */
export interface ColorPickerValueCommittedEvent {
  value: string | null
  details: ColorPickerRootCommitEventDetails
}

/** Every part of the color picker, for `imports: [ColorPicker]`. */
export const ColorPicker = [
  ColorPickerRoot,
  ColorPickerTrigger,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerPopup,
  ColorPickerClose,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerWheel,
  ColorPickerWheelThumb,
  ColorPickerInput,
  ColorPickerChannelInput,
  ColorPickerSwatch,
  ColorPickerValue,
  ColorPickerEyeDropper,
] as const
