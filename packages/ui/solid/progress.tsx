import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Progress as ProgressPrimitive } from '@hamur/ui-solid/progress'
import type {
  ProgressIndicatorProps,
  ProgressLabelProps,
  ProgressRootProps,
  ProgressTrackProps,
  ProgressValueProps,
} from '@hamur/ui-solid/progress'
import {
  progressClassName,
  progressIndicatorClassName,
  progressLabelClassName,
  progressTrackClassName,
  progressValueClassName,
} from '../styles/progress.ts'
import { cn } from '../styles/utils.ts'

// The root renders its children (a label, a value) and then the track and indicator, as in
// base-vega, so they are elements, not a function of the root's state. `value` is passed
// explicitly (`omit`'s rest type loses it).
function Progress(props: Omit<ProgressRootProps, 'children'> & { children?: JSX.Element }) {
  const rest = omit(props, 'class', 'children', 'value')
  return (
    <ProgressPrimitive.Root
      value={props.value}
      data-slot="progress"
      class={cn(progressClassName, props.class)}
      {...rest}
    >
      {props.children}
      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack(props: ProgressTrackProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressPrimitive.Track
      class={cn(progressTrackClassName, props.class)}
      data-slot="progress-track"
      {...rest}
    />
  )
}

function ProgressIndicator(props: ProgressIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      class={cn(progressIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressLabel(props: ProgressLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressPrimitive.Label
      class={cn(progressLabelClassName, props.class)}
      data-slot="progress-label"
      {...rest}
    />
  )
}

function ProgressValue(props: ProgressValueProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressPrimitive.Value
      class={cn(progressValueClassName, props.class)}
      data-slot="progress-value"
      {...rest}
    />
  )
}

export { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue }
