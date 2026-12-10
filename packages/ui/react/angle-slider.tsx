'use client'

import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-react/angle-slider'
import {
  angleSliderClassName,
  angleSliderControlClassName,
  angleSliderIndicatorClassName,
  angleSliderLabelClassName,
  angleSliderMarkerClassName,
  angleSliderThumbClassName,
  angleSliderValueClassName,
} from '../styles/angle-slider.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/angle-slider.md, decision 56).
// One name per part; the Indicator, Markers, Value and Thumb go inside the Control, the dial.

function AngleSlider({ className, ...props }: AngleSliderPrimitive.Root.Props) {
  return (
    <AngleSliderPrimitive.Root
      data-slot="angle-slider"
      className={cn(angleSliderClassName, className)}
      {...props}
    />
  )
}

function AngleSliderLabel({ className, ...props }: AngleSliderPrimitive.Label.Props) {
  return (
    <AngleSliderPrimitive.Label
      data-slot="angle-slider-label"
      className={cn(angleSliderLabelClassName, className)}
      {...props}
    />
  )
}

function AngleSliderControl({ className, ...props }: AngleSliderPrimitive.Control.Props) {
  return (
    <AngleSliderPrimitive.Control
      data-slot="angle-slider-control"
      className={cn(angleSliderControlClassName, className)}
      {...props}
    />
  )
}

function AngleSliderIndicator({ className, ...props }: AngleSliderPrimitive.Indicator.Props) {
  return (
    <AngleSliderPrimitive.Indicator
      data-slot="angle-slider-indicator"
      className={cn(angleSliderIndicatorClassName, className)}
      {...props}
    />
  )
}

function AngleSliderMarker({ className, ...props }: AngleSliderPrimitive.Marker.Props) {
  return (
    <AngleSliderPrimitive.Marker
      data-slot="angle-slider-marker"
      className={cn(angleSliderMarkerClassName, className)}
      {...props}
    />
  )
}

function AngleSliderThumb({ className, ...props }: AngleSliderPrimitive.Thumb.Props) {
  return (
    <AngleSliderPrimitive.Thumb
      data-slot="angle-slider-thumb"
      className={cn(angleSliderThumbClassName, className)}
      {...props}
    />
  )
}

function AngleSliderValue({ className, ...props }: AngleSliderPrimitive.Value.Props) {
  return (
    <AngleSliderPrimitive.Value
      data-slot="angle-slider-value"
      className={cn(angleSliderValueClassName, className)}
      {...props}
    />
  )
}

export {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
}
