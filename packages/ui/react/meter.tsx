'use client'

import { Meter as MeterPrimitive } from '@hamur/ui-react/meter'
import {
  meterClassName,
  meterIndicatorClassName,
  meterLabelClassName,
  meterTrackClassName,
  meterValueClassName,
} from '../styles/meter.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10), laid out as base-vega's
// Progress: the root renders its children (a label, a value) and then the track and indicator.
function Meter({ className, children, value, ...props }: MeterPrimitive.Root.Props) {
  return (
    <MeterPrimitive.Root
      value={value}
      data-slot="meter"
      className={cn(meterClassName, className)}
      {...props}
    >
      {children}
      <MeterTrack>
        <MeterIndicator />
      </MeterTrack>
    </MeterPrimitive.Root>
  )
}

function MeterTrack({ className, ...props }: MeterPrimitive.Track.Props) {
  return (
    <MeterPrimitive.Track
      data-slot="meter-track"
      className={cn(meterTrackClassName, className)}
      {...props}
    />
  )
}

function MeterIndicator({ className, ...props }: MeterPrimitive.Indicator.Props) {
  return (
    <MeterPrimitive.Indicator
      data-slot="meter-indicator"
      className={cn(meterIndicatorClassName, className)}
      {...props}
    />
  )
}

function MeterLabel({ className, ...props }: MeterPrimitive.Label.Props) {
  return (
    <MeterPrimitive.Label
      data-slot="meter-label"
      className={cn(meterLabelClassName, className)}
      {...props}
    />
  )
}

function MeterValue({ className, ...props }: MeterPrimitive.Value.Props) {
  return (
    <MeterPrimitive.Value
      data-slot="meter-value"
      className={cn(meterValueClassName, className)}
      {...props}
    />
  )
}

export { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue }
