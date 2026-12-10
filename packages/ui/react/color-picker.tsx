'use client'

import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-react/color-picker'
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
function ColorPicker({ className, ...props }: ColorPickerPrimitive.Root.Props) {
  return (
    <ColorPickerPrimitive.Root
      data-slot="color-picker"
      className={cn(colorPickerClassName, className)}
      {...props}
    />
  )
}

function ColorPickerTrigger({
  className,
  variant = 'outline',
  children,
  ...props
}: ColorPickerPrimitive.Trigger.Props & Pick<ButtonVariants, 'variant'>) {
  return (
    <ColorPickerPrimitive.Trigger
      data-slot="color-picker-trigger"
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    >
      <span aria-hidden="true" className={colorPickerTriggerSwatchClassName} />
      {children}
    </ColorPickerPrimitive.Trigger>
  )
}

function ColorPickerPortal({ ...props }: ColorPickerPrimitive.Portal.Props) {
  return <ColorPickerPrimitive.Portal data-slot="color-picker-portal" {...props} />
}

function ColorPickerPositioner({
  className,
  sideOffset = 4,
  ...props
}: ColorPickerPrimitive.Positioner.Props) {
  return (
    <ColorPickerPrimitive.Positioner
      data-slot="color-picker-positioner"
      sideOffset={sideOffset}
      className={cn(colorPickerPositionerClassName, className)}
      {...props}
    />
  )
}

function ColorPickerPopup({ className, ...props }: ColorPickerPrimitive.Popup.Props) {
  return (
    <ColorPickerPrimitive.Popup
      data-slot="color-picker-popup"
      className={cn(colorPickerPopupClassName, className)}
      {...props}
    />
  )
}

function ColorPickerClose({
  className,
  variant = 'outline',
  size = 'sm',
  children,
  ...props
}: ColorPickerPrimitive.Close.Props & ButtonVariants) {
  return (
    <ColorPickerPrimitive.Close
      data-slot="color-picker-close"
      className={cn(buttonVariants({ variant, size }), colorPickerCloseClassName, className)}
      {...props}
    >
      {children ?? 'Done'}
    </ColorPickerPrimitive.Close>
  )
}

function ColorPickerArea({ className, ...props }: ColorPickerPrimitive.Area.Props) {
  return (
    <ColorPickerPrimitive.Area
      data-slot="color-picker-area"
      className={cn(colorPickerAreaClassName, className)}
      {...props}
    />
  )
}

function ColorPickerAreaThumb({ className, ...props }: ColorPickerPrimitive.AreaThumb.Props) {
  return (
    <ColorPickerPrimitive.AreaThumb
      data-slot="color-picker-area-thumb"
      className={cn(colorPickerAreaThumbClassName, className)}
      {...props}
    />
  )
}

function ColorPickerChannelSlider({
  className,
  ...props
}: ColorPickerPrimitive.ChannelSlider.Props) {
  return (
    <ColorPickerPrimitive.ChannelSlider
      data-slot="color-picker-channel-slider"
      className={cn(colorPickerChannelSliderClassName, className)}
      {...props}
    />
  )
}

function ColorPickerChannelSliderThumb({
  className,
  ...props
}: ColorPickerPrimitive.ChannelSliderThumb.Props) {
  return (
    <ColorPickerPrimitive.ChannelSliderThumb
      data-slot="color-picker-channel-slider-thumb"
      className={cn(colorPickerChannelSliderThumbClassName, className)}
      {...props}
    />
  )
}

function ColorPickerWheel({ className, ...props }: ColorPickerPrimitive.Wheel.Props) {
  return (
    <ColorPickerPrimitive.Wheel
      data-slot="color-picker-wheel"
      className={cn(colorPickerWheelClassName, className)}
      {...props}
    />
  )
}

function ColorPickerWheelThumb({ className, ...props }: ColorPickerPrimitive.WheelThumb.Props) {
  return (
    <ColorPickerPrimitive.WheelThumb
      data-slot="color-picker-wheel-thumb"
      className={cn(colorPickerWheelThumbClassName, className)}
      {...props}
    />
  )
}

function ColorPickerInput({ className, ...props }: ColorPickerPrimitive.Input.Props) {
  return (
    <ColorPickerPrimitive.Input
      data-slot="color-picker-input"
      className={cn(colorPickerInputClassName, className)}
      {...props}
    />
  )
}

function ColorPickerChannelInput({ className, ...props }: ColorPickerPrimitive.ChannelInput.Props) {
  return (
    <ColorPickerPrimitive.ChannelInput
      data-slot="color-picker-channel-input"
      className={cn(colorPickerChannelInputClassName, className)}
      {...props}
    />
  )
}

function ColorPickerSwatch({ className, ...props }: ColorPickerPrimitive.Swatch.Props) {
  return (
    <ColorPickerPrimitive.Swatch
      data-slot="color-picker-swatch"
      className={cn(colorPickerSwatchClassName, className)}
      {...props}
    />
  )
}

function ColorPickerValue({ className, ...props }: ColorPickerPrimitive.Value.Props) {
  return (
    <ColorPickerPrimitive.Value
      data-slot="color-picker-value"
      className={cn(colorPickerValueClassName, className)}
      {...props}
    />
  )
}

// lucide's Pipette, inline and hidden from assistive technology (10 · As built, BN-309); the
// button keeps Base UI's `labels.eyeDropper` as its name.
function ColorPickerEyeDropper({
  className,
  variant = 'outline',
  size = 'icon',
  children,
  ...props
}: ColorPickerPrimitive.EyeDropper.Props & ButtonVariants) {
  return (
    <ColorPickerPrimitive.EyeDropper
      data-slot="color-picker-eye-dropper"
      className={cn(buttonVariants({ variant, size }), colorPickerEyeDropperClassName, className)}
      {...props}
    >
      {children ?? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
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
