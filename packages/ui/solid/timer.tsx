import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Timer as TimerPrimitive } from '@hamur/ui-solid/timer'
import type {
  TimerLabelProps,
  TimerRootProps,
  TimerSegmentLabelProps,
  TimerSegmentProps,
  TimerSeparatorProps,
  TimerTriggerProps,
  TimerValueProps,
} from '@hamur/ui-solid/timer'
import type { VariantProps } from 'class-variance-authority'
import {
  timerClassName,
  timerLabelClassName,
  timerSegmentClassName,
  timerSegmentLabelClassName,
  timerSeparatorClassName,
  timerTriggerClassName,
  timerTriggerPauseClassName,
  timerTriggerPlayClassName,
  timerTriggerRestartClassName,
  timerValueClassName,
} from '../styles/timer.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

function Timer(props: TimerRootProps) {
  const rest = omit(props, 'class')
  return <TimerPrimitive.Root data-slot="timer" class={cn(timerClassName, props.class)} {...rest} />
}

function TimerLabel(props: TimerLabelProps) {
  const rest = omit(props, 'class')
  return (
    <TimerPrimitive.Label
      data-slot="timer-label"
      class={cn(timerLabelClassName, props.class)}
      {...rest}
    />
  )
}

function TimerValue(props: TimerValueProps) {
  const rest = omit(props, 'class')
  return (
    <TimerPrimitive.Value
      data-slot="timer-value"
      class={cn(timerValueClassName, props.class)}
      {...rest}
    />
  )
}

function TimerSegment(props: TimerSegmentProps) {
  const rest = omit(props, 'class', 'unit')
  return (
    <TimerPrimitive.Segment
      unit={props.unit}
      data-slot="timer-segment"
      class={cn(timerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function TimerSegmentLabel(props: TimerSegmentLabelProps) {
  const rest = omit(props, 'class', 'unit')
  return (
    <TimerPrimitive.SegmentLabel
      unit={props.unit}
      data-slot="timer-segment-label"
      class={cn(timerSegmentLabelClassName, props.class)}
      {...rest}
    />
  )
}

function TimerSeparator(props: TimerSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <TimerPrimitive.Separator
      data-slot="timer-separator"
      class={cn(timerSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function TimerTrigger(props: TimerTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'action', 'variant', 'size', 'children')
  return (
    <TimerPrimitive.Trigger
      action={props.action}
      data-slot="timer-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon' }),
        timerTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={timerTriggerPlayClassName}>
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </SvgIcon>
          <SvgIcon class={timerTriggerPauseClassName}>
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </SvgIcon>
          <SvgIcon class={timerTriggerRestartClassName}>
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </SvgIcon>
        </>
      )}
    </TimerPrimitive.Trigger>
  )
}

export {
  Timer,
  TimerLabel,
  TimerSegment,
  TimerSegmentLabel,
  TimerSeparator,
  TimerTrigger,
  TimerValue,
}
