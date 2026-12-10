'use client'

import type * as React from 'react'
import { Timer as TimerPrimitive } from '@hamur/ui-react/timer'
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

function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function Timer({ className, ...props }: TimerPrimitive.Root.Props) {
  return (
    <TimerPrimitive.Root data-slot="timer" className={cn(timerClassName, className)} {...props} />
  )
}

function TimerLabel({ className, ...props }: TimerPrimitive.Label.Props) {
  return (
    <TimerPrimitive.Label
      data-slot="timer-label"
      className={cn(timerLabelClassName, className)}
      {...props}
    />
  )
}

function TimerValue({ className, ...props }: TimerPrimitive.Value.Props) {
  return (
    <TimerPrimitive.Value
      data-slot="timer-value"
      className={cn(timerValueClassName, className)}
      {...props}
    />
  )
}

function TimerSegment({ className, ...props }: TimerPrimitive.Segment.Props) {
  return (
    <TimerPrimitive.Segment
      data-slot="timer-segment"
      className={cn(timerSegmentClassName, className)}
      {...props}
    />
  )
}

function TimerSegmentLabel({ className, ...props }: TimerPrimitive.SegmentLabel.Props) {
  return (
    <TimerPrimitive.SegmentLabel
      data-slot="timer-segment-label"
      className={cn(timerSegmentLabelClassName, className)}
      {...props}
    />
  )
}

function TimerSeparator({ className, ...props }: TimerPrimitive.Separator.Props) {
  return (
    <TimerPrimitive.Separator
      data-slot="timer-separator"
      className={cn(timerSeparatorClassName, className)}
      {...props}
    />
  )
}

function TimerTrigger({
  className,
  variant = 'outline',
  size = 'icon',
  children,
  ...props
}: TimerPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <TimerPrimitive.Trigger
      data-slot="timer-trigger"
      className={cn(buttonVariants({ variant, size }), timerTriggerClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={timerTriggerPlayClassName}>
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </SvgIcon>
          <SvgIcon className={timerTriggerPauseClassName}>
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </SvgIcon>
          <SvgIcon className={timerTriggerRestartClassName}>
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
