import { omit } from 'solid-js'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-solid/color-picker'
import type {
  ColorPickerAreaProps,
  ColorPickerAreaThumbProps,
  ColorPickerChannelInputProps,
  ColorPickerChannelSliderProps,
  ColorPickerChannelSliderThumbProps,
  ColorPickerCloseProps,
  ColorPickerEyeDropperProps,
  ColorPickerInputProps,
  ColorPickerPopupProps,
  ColorPickerPortalProps,
  ColorPickerPositionerProps,
  ColorPickerRootProps,
  ColorPickerSwatchProps,
  ColorPickerTriggerProps,
  ColorPickerValueProps,
  ColorPickerWheelProps,
  ColorPickerWheelThumbProps,
} from '@hamur/ui-solid/color-picker'
import type { VariantProps } from 'class-variance-authority'
import {
  colorPickerAreaClassName,
  colorPickerAreaThumbClassName,
  colorPickerChannelInputClassName,
  colorPickerChannelSliderClassName,
  colorPickerChannelSliderThumbClassName,
  colorPickerClassName,
  colorPickerCloseClassName,
  colorPickerEyeDropperClassName,
  colorPickerInputClassName,
  colorPickerPopupClassName,
  colorPickerPositionerClassName,
  colorPickerSwatchClassName,
  colorPickerTriggerSwatchClassName,
  colorPickerValueClassName,
  colorPickerWheelClassName,
  colorPickerWheelThumbClassName,
} from '../styles/color-picker.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `Portal` > `Positioner` > `Popup`, as the headless anatomy has it.
function ColorPicker(props: ColorPickerRootProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Root
      data-slot="color-picker"
      class={cn(colorPickerClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerTrigger(props: ColorPickerTriggerProps & Pick<ButtonVariants, 'variant'>) {
  const rest = omit(props, 'class', 'variant', 'children')
  return (
    <ColorPickerPrimitive.Trigger
      data-slot="color-picker-trigger"
      class={cn(buttonVariants({ variant: props.variant ?? 'outline', class: props.class }))}
      {...rest}
    >
      <span aria-hidden="true" class={colorPickerTriggerSwatchClassName} />
      {props.children}
    </ColorPickerPrimitive.Trigger>
  )
}

function ColorPickerPortal(props: ColorPickerPortalProps) {
  return <ColorPickerPrimitive.Portal data-slot="color-picker-portal" {...props} />
}

function ColorPickerPositioner(props: ColorPickerPositionerProps) {
  const rest = omit(props, 'class', 'sideOffset')
  return (
    <ColorPickerPrimitive.Positioner
      data-slot="color-picker-positioner"
      sideOffset={props.sideOffset ?? 4}
      class={cn(colorPickerPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerPopup(props: ColorPickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Popup
      data-slot="color-picker-popup"
      class={cn(colorPickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerClose(props: ColorPickerCloseProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <ColorPickerPrimitive.Close
      data-slot="color-picker-close"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        colorPickerCloseClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? 'Done'}
    </ColorPickerPrimitive.Close>
  )
}

function ColorPickerArea(props: ColorPickerAreaProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Area
      data-slot="color-picker-area"
      class={cn(colorPickerAreaClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerAreaThumb(props: ColorPickerAreaThumbProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.AreaThumb
      data-slot="color-picker-area-thumb"
      class={cn(colorPickerAreaThumbClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerChannelSlider(props: ColorPickerChannelSliderProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.ChannelSlider
      data-slot="color-picker-channel-slider"
      class={cn(colorPickerChannelSliderClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerChannelSliderThumb(props: ColorPickerChannelSliderThumbProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.ChannelSliderThumb
      data-slot="color-picker-channel-slider-thumb"
      class={cn(colorPickerChannelSliderThumbClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerWheel(props: ColorPickerWheelProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Wheel
      data-slot="color-picker-wheel"
      class={cn(colorPickerWheelClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerWheelThumb(props: ColorPickerWheelThumbProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.WheelThumb
      data-slot="color-picker-wheel-thumb"
      class={cn(colorPickerWheelThumbClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerInput(props: ColorPickerInputProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Input
      data-slot="color-picker-input"
      class={cn(colorPickerInputClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerChannelInput(props: ColorPickerChannelInputProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.ChannelInput
      data-slot="color-picker-channel-input"
      class={cn(colorPickerChannelInputClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerSwatch(props: ColorPickerSwatchProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Swatch
      data-slot="color-picker-swatch"
      class={cn(colorPickerSwatchClassName, props.class)}
      {...rest}
    />
  )
}

function ColorPickerValue(props: ColorPickerValueProps) {
  const rest = omit(props, 'class')
  return (
    <ColorPickerPrimitive.Value
      data-slot="color-picker-value"
      class={cn(colorPickerValueClassName, props.class)}
      {...rest}
    />
  )
}

// lucide's Pipette, inline and hidden from assistive technology (10 · As built, BN-309); the
// button keeps Base UI's `labels.eyeDropper` as its name.
function ColorPickerEyeDropper(props: ColorPickerEyeDropperProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <ColorPickerPrimitive.EyeDropper
      data-slot="color-picker-eye-dropper"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon' }),
        colorPickerEyeDropperClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12" />
          <path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z" />
          <path d="m2 22 .414-.414" />
        </svg>
      )}
    </ColorPickerPrimitive.EyeDropper>
  )
}

export {
  ColorPicker,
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
  ColorPickerSwatch,
  ColorPickerTrigger,
  ColorPickerValue,
  ColorPickerWheel,
  ColorPickerWheelThumb,
}
