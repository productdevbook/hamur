import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Meter as MeterPrimitive } from '@hamur/ui-solid/meter'
import type {
  MeterIndicatorProps,
  MeterLabelProps,
  MeterRootProps,
  MeterTrackProps,
  MeterValueProps,
} from '@hamur/ui-solid/meter'
import {
  meterClassName,
  meterIndicatorClassName,
  meterLabelClassName,
  meterTrackClassName,
  meterValueClassName,
} from '../styles/meter.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10), laid out as base-vega's
// Progress: the root renders its children (a label, a value) and then the track and indicator, so
// they are elements, not a function of the root's state. `value` is passed explicitly (`omit`'s
// rest type loses it).
function Meter(props: Omit<MeterRootProps, 'children'> & { children?: JSX.Element }) {
  const rest = omit(props, 'class', 'children', 'value')
  return (
    <MeterPrimitive.Root
      value={props.value}
      data-slot="meter"
      class={cn(meterClassName, props.class)}
      {...rest}
    >
      {props.children}
      <MeterTrack>
        <MeterIndicator />
      </MeterTrack>
    </MeterPrimitive.Root>
  )
}

function MeterTrack(props: MeterTrackProps) {
  const rest = omit(props, 'class')
  return (
    <MeterPrimitive.Track
      data-slot="meter-track"
      class={cn(meterTrackClassName, props.class)}
      {...rest}
    />
  )
}

function MeterIndicator(props: MeterIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <MeterPrimitive.Indicator
      data-slot="meter-indicator"
      class={cn(meterIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function MeterLabel(props: MeterLabelProps) {
  const rest = omit(props, 'class')
  return (
    <MeterPrimitive.Label
      data-slot="meter-label"
      class={cn(meterLabelClassName, props.class)}
      {...rest}
    />
  )
}

function MeterValue(props: MeterValueProps) {
  const rest = omit(props, 'class')
  return (
    <MeterPrimitive.Value
      data-slot="meter-value"
      class={cn(meterValueClassName, props.class)}
      {...rest}
    />
  )
}

export { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue }
