import {
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelInput,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerClose,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerPopup,
  ColorPickerPositioner,
  ColorPickerRoot,
  ColorPickerSwatch,
  ColorPickerTrigger,
  ColorPickerValue,
  ColorPickerWheel,
  ColorPickerWheelThumb,
  ColorPickerPortal,
} from '../../../../src/color-picker'
import type { PartDef } from '../../renderer'
import { popoverBasedPortal } from '../popover/based'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const ColorPicker = {
  Root: part(ColorPickerRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
    onOpenChange: ['openChange', (event) => [event.open, event.details]],
    onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
  }),
  Trigger: part(ColorPickerTrigger, 'button'),
  Portal: popoverBasedPortal(ColorPickerPortal, 'hamurColorPickerPortal', 'ColorPicker'),
  Positioner: part(ColorPickerPositioner, 'div'),
  Popup: part(ColorPickerPopup, 'div'),
  Close: part(ColorPickerClose, 'button'),
  Area: part(ColorPickerArea, 'div'),
  AreaThumb: part(ColorPickerAreaThumb, 'div'),
  ChannelSlider: part(ColorPickerChannelSlider, 'div'),
  ChannelSliderThumb: part(ColorPickerChannelSliderThumb, 'div'),
  Wheel: part(ColorPickerWheel, 'div'),
  WheelThumb: part(ColorPickerWheelThumb, 'div'),
  Input: part(ColorPickerInput, 'input'),
  ChannelInput: part(ColorPickerChannelInput, 'input'),
  Swatch: part(ColorPickerSwatch, 'div'),
  Value: part(ColorPickerValue, 'span'),
  EyeDropper: part(ColorPickerEyeDropper, 'button'),
}
