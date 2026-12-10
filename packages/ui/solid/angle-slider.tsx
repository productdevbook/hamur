import { omit } from 'solid-js'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-solid/angle-slider'
import type {
  AngleSliderControlProps,
  AngleSliderIndicatorProps,
  AngleSliderLabelProps,
  AngleSliderMarkerProps,
  AngleSliderRootProps,
  AngleSliderThumbProps,
  AngleSliderValueProps,
} from '@hamur/ui-solid/angle-slider'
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
// The Marker's `value` is passed explicitly (`omit`'s rest type loses it).

function AngleSlider(props: AngleSliderRootProps) {
  const rest = omit(props, 'class')
  return (
    <AngleSliderPrimitive.Root
      data-slot="angle-slider"
      class={cn(angleSliderClassName, props.class)}
      {...rest}
    />
  )
}

function AngleSliderLabel(props: AngleSliderLabelProps) {
  const rest = omit(props, 'class')
  return (
    <AngleSliderPrimitive.Label
      data-slot="angle-slider-label"
      class={cn(angleSliderLabelClassName, props.class)}
      {...rest}
    />
  )
}

function AngleSliderControl(props: AngleSliderControlProps) {
  const rest = omit(props, 'class')
  return (
    <AngleSliderPrimitive.Control
      data-slot="angle-slider-control"
      class={cn(angleSliderControlClassName, props.class)}
      {...rest}
    />
  )
}

function AngleSliderIndicator(props: AngleSliderIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <AngleSliderPrimitive.Indicator
      data-slot="angle-slider-indicator"
      class={cn(angleSliderIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function AngleSliderMarker(props: AngleSliderMarkerProps) {
  const rest = omit(props, 'class', 'value')
  return (
    <AngleSliderPrimitive.Marker
      value={props.value}
      data-slot="angle-slider-marker"
      class={cn(angleSliderMarkerClassName, props.class)}
      {...rest}
    />
  )
}

function AngleSliderThumb(props: AngleSliderThumbProps) {
  const rest = omit(props, 'class')
  return (
    <AngleSliderPrimitive.Thumb
      data-slot="angle-slider-thumb"
      class={cn(angleSliderThumbClassName, props.class)}
      {...rest}
    />
  )
}

function AngleSliderValue(props: AngleSliderValueProps) {
  const rest = omit(props, 'class')
  return (
    <AngleSliderPrimitive.Value
      data-slot="angle-slider-value"
      class={cn(angleSliderValueClassName, props.class)}
      {...rest}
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
