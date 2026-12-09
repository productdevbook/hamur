'use client'

import type * as React from 'react'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-react/scheduler'
import type { VariantProps } from 'class-variance-authority'
import {
  schedulerAgendaClassName,
  schedulerAgendaDayClassName,
  schedulerAgendaHeadingClassName,
  schedulerClassName,
  schedulerEmptyClassName,
  schedulerEventClassName,
  schedulerGridBodyClassName,
  schedulerGridClassName,
  schedulerGridHeaderClassName,
  schedulerGridRowClassName,
  schedulerHeaderCellClassName,
  schedulerHeadingClassName,
  schedulerMoreButtonClassName,
  schedulerMoveHandleClassName,
  schedulerMoveHandleIconClassName,
  schedulerNavigationButtonClassName,
  schedulerNavigationIconClassName,
  schedulerNowIndicatorClassName,
  schedulerPlaceholderClassName,
  schedulerResizeHandleClassName,
  schedulerRowHeaderClassName,
  schedulerSlotClassName,
} from '../styles/scheduler.ts'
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

function Scheduler({ className, ...props }: SchedulerPrimitive.Root.Props) {
  return (
    <SchedulerPrimitive.Root
      data-slot="scheduler"
      className={cn(schedulerClassName, className)}
      {...props}
    />
  )
}

function SchedulerHeading({ className, ...props }: SchedulerPrimitive.Heading.Props) {
  return (
    <SchedulerPrimitive.Heading
      data-slot="scheduler-heading"
      className={cn(schedulerHeadingClassName, className)}
      {...props}
    />
  )
}

function SchedulerPrevButton({
  className,
  variant = 'outline',
  size = 'icon-sm',
  children,
  ...props
}: SchedulerPrimitive.PrevButton.Props & ButtonVariants) {
  return (
    <SchedulerPrimitive.PrevButton
      data-slot="scheduler-prev-button"
      className={cn(
        buttonVariants({ variant, size }),
        schedulerNavigationButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon className={schedulerNavigationIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </SchedulerPrimitive.PrevButton>
  )
}

function SchedulerNextButton({
  className,
  variant = 'outline',
  size = 'icon-sm',
  children,
  ...props
}: SchedulerPrimitive.NextButton.Props & ButtonVariants) {
  return (
    <SchedulerPrimitive.NextButton
      data-slot="scheduler-next-button"
      className={cn(
        buttonVariants({ variant, size }),
        schedulerNavigationButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon className={schedulerNavigationIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </SchedulerPrimitive.NextButton>
  )
}

function SchedulerTodayButton({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: SchedulerPrimitive.TodayButton.Props & ButtonVariants) {
  return (
    <SchedulerPrimitive.TodayButton
      data-slot="scheduler-today-button"
      className={cn(
        buttonVariants({ variant, size }),
        schedulerNavigationButtonClassName,
        className,
      )}
      {...props}
    />
  )
}

function SchedulerGrid({ className, ...props }: SchedulerPrimitive.Grid.Props) {
  return (
    <SchedulerPrimitive.Grid
      data-slot="scheduler-grid"
      className={cn(schedulerGridClassName, className)}
      {...props}
    />
  )
}

function SchedulerGridHeader({ className, ...props }: SchedulerPrimitive.GridHeader.Props) {
  return (
    <SchedulerPrimitive.GridHeader
      data-slot="scheduler-grid-header"
      className={cn(schedulerGridHeaderClassName, className)}
      {...props}
    />
  )
}

function SchedulerGridBody({ className, ...props }: SchedulerPrimitive.GridBody.Props) {
  return (
    <SchedulerPrimitive.GridBody
      data-slot="scheduler-grid-body"
      className={cn(schedulerGridBodyClassName, className)}
      {...props}
    />
  )
}

function SchedulerGridRow({ className, ...props }: SchedulerPrimitive.GridRow.Props) {
  return (
    <SchedulerPrimitive.GridRow
      data-slot="scheduler-grid-row"
      className={cn(schedulerGridRowClassName, className)}
      {...props}
    />
  )
}

function SchedulerHeaderCell({ className, ...props }: SchedulerPrimitive.HeaderCell.Props) {
  return (
    <SchedulerPrimitive.HeaderCell
      data-slot="scheduler-header-cell"
      className={cn(schedulerHeaderCellClassName, className)}
      {...props}
    />
  )
}

function SchedulerRowHeader({ className, ...props }: SchedulerPrimitive.RowHeader.Props) {
  return (
    <SchedulerPrimitive.RowHeader
      data-slot="scheduler-row-header"
      className={cn(schedulerRowHeaderClassName, className)}
      {...props}
    />
  )
}

function SchedulerSlot({ className, ...props }: SchedulerPrimitive.Slot.Props) {
  return (
    <SchedulerPrimitive.Slot
      data-slot="scheduler-slot"
      className={cn(schedulerSlotClassName, className)}
      {...props}
    />
  )
}

function SchedulerEvent({ className, ...props }: SchedulerPrimitive.Event.Props) {
  return (
    <SchedulerPrimitive.Event
      data-slot="scheduler-event"
      className={cn(schedulerEventClassName, className)}
      {...props}
    />
  )
}

function SchedulerMoveHandle({
  className,
  children,
  ...props
}: SchedulerPrimitive.MoveHandle.Props) {
  return (
    <SchedulerPrimitive.MoveHandle
      data-slot="scheduler-move-handle"
      className={cn(schedulerMoveHandleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={schedulerMoveHandleIconClassName}>
          <circle cx="9" cy="12" r="1" />
          <circle cx="9" cy="5" r="1" />
          <circle cx="9" cy="19" r="1" />
          <circle cx="15" cy="12" r="1" />
          <circle cx="15" cy="5" r="1" />
          <circle cx="15" cy="19" r="1" />
        </SvgIcon>
      )}
    </SchedulerPrimitive.MoveHandle>
  )
}

function SchedulerResizeHandle({ className, ...props }: SchedulerPrimitive.ResizeHandle.Props) {
  return (
    <SchedulerPrimitive.ResizeHandle
      data-slot="scheduler-resize-handle"
      className={cn(schedulerResizeHandleClassName, className)}
      {...props}
    />
  )
}

function SchedulerPlaceholder({ className, ...props }: SchedulerPrimitive.Placeholder.Props) {
  return (
    <SchedulerPrimitive.Placeholder
      data-slot="scheduler-placeholder"
      className={cn(schedulerPlaceholderClassName, className)}
      {...props}
    />
  )
}

function SchedulerNowIndicator({ className, ...props }: SchedulerPrimitive.NowIndicator.Props) {
  return (
    <SchedulerPrimitive.NowIndicator
      data-slot="scheduler-now-indicator"
      className={cn(schedulerNowIndicatorClassName, className)}
      {...props}
    />
  )
}

function SchedulerMoreButton({ className, ...props }: SchedulerPrimitive.MoreButton.Props) {
  return (
    <SchedulerPrimitive.MoreButton
      data-slot="scheduler-more-button"
      className={cn(schedulerMoreButtonClassName, className)}
      {...props}
    />
  )
}

function SchedulerAgenda({ className, ...props }: SchedulerPrimitive.Agenda.Props) {
  return (
    <SchedulerPrimitive.Agenda
      data-slot="scheduler-agenda"
      className={cn(schedulerAgendaClassName, className)}
      {...props}
    />
  )
}

function SchedulerAgendaDay({ className, ...props }: SchedulerPrimitive.AgendaDay.Props) {
  return (
    <SchedulerPrimitive.AgendaDay
      data-slot="scheduler-agenda-day"
      className={cn(schedulerAgendaDayClassName, className)}
      {...props}
    />
  )
}

function SchedulerAgendaHeading({ className, ...props }: SchedulerPrimitive.AgendaHeading.Props) {
  return (
    <SchedulerPrimitive.AgendaHeading
      data-slot="scheduler-agenda-heading"
      className={cn(schedulerAgendaHeadingClassName, className)}
      {...props}
    />
  )
}

function SchedulerEmpty({ className, ...props }: SchedulerPrimitive.Empty.Props) {
  return (
    <SchedulerPrimitive.Empty
      data-slot="scheduler-empty"
      className={cn(schedulerEmptyClassName, className)}
      {...props}
    />
  )
}

export {
  Scheduler,
  SchedulerAgenda,
  SchedulerAgendaDay,
  SchedulerAgendaHeading,
  SchedulerEmpty,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoreButton,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
}
