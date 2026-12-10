import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-solid/scheduler'
import type {
  SchedulerAgendaDayProps,
  SchedulerAgendaHeadingProps,
  SchedulerAgendaProps,
  SchedulerEmptyProps,
  SchedulerEventProps,
  SchedulerGridBodyProps,
  SchedulerGridHeaderProps,
  SchedulerGridProps,
  SchedulerGridRowProps,
  SchedulerHeaderCellProps,
  SchedulerHeadingProps,
  SchedulerMoreButtonProps,
  SchedulerMoveHandleProps,
  SchedulerNextButtonProps,
  SchedulerNowIndicatorProps,
  SchedulerPlaceholderProps,
  SchedulerPrevButtonProps,
  SchedulerResizeHandleProps,
  SchedulerRootProps,
  SchedulerRowHeaderProps,
  SchedulerSlotProps,
  SchedulerTodayButtonProps,
} from '@hamur/ui-solid/scheduler'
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

function Scheduler(props: SchedulerRootProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Root
      data-slot="scheduler"
      class={cn(schedulerClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerHeading(props: SchedulerHeadingProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Heading
      data-slot="scheduler-heading"
      class={cn(schedulerHeadingClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerPrevButton(props: SchedulerPrevButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SchedulerPrimitive.PrevButton
      data-slot="scheduler-prev-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        schedulerNavigationButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={schedulerNavigationIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </SchedulerPrimitive.PrevButton>
  )
}

function SchedulerNextButton(props: SchedulerNextButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SchedulerPrimitive.NextButton
      data-slot="scheduler-next-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        schedulerNavigationButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={schedulerNavigationIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </SchedulerPrimitive.NextButton>
  )
}

function SchedulerTodayButton(props: SchedulerTodayButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SchedulerPrimitive.TodayButton
      data-slot="scheduler-today-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        schedulerNavigationButtonClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function SchedulerGrid(props: SchedulerGridProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Grid
      data-slot="scheduler-grid"
      class={cn(schedulerGridClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerGridHeader(props: SchedulerGridHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.GridHeader
      data-slot="scheduler-grid-header"
      class={cn(schedulerGridHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerGridBody(props: SchedulerGridBodyProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.GridBody
      data-slot="scheduler-grid-body"
      class={cn(schedulerGridBodyClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerGridRow(props: SchedulerGridRowProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.GridRow
      data-slot="scheduler-grid-row"
      class={cn(schedulerGridRowClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerHeaderCell(props: SchedulerHeaderCellProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.HeaderCell
      data-slot="scheduler-header-cell"
      class={cn(schedulerHeaderCellClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerRowHeader(props: SchedulerRowHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.RowHeader
      data-slot="scheduler-row-header"
      class={cn(schedulerRowHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerSlot(props: SchedulerSlotProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Slot
      data-slot="scheduler-slot"
      class={cn(schedulerSlotClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerEvent(props: SchedulerEventProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Event
      data-slot="scheduler-event"
      class={cn(schedulerEventClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerMoveHandle(props: SchedulerMoveHandleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <SchedulerPrimitive.MoveHandle
      data-slot="scheduler-move-handle"
      class={cn(schedulerMoveHandleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={schedulerMoveHandleIconClassName}>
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

function SchedulerResizeHandle(props: SchedulerResizeHandleProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.ResizeHandle
      data-slot="scheduler-resize-handle"
      class={cn(schedulerResizeHandleClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerPlaceholder(props: SchedulerPlaceholderProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Placeholder
      data-slot="scheduler-placeholder"
      class={cn(schedulerPlaceholderClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerNowIndicator(props: SchedulerNowIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.NowIndicator
      data-slot="scheduler-now-indicator"
      class={cn(schedulerNowIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerMoreButton(props: SchedulerMoreButtonProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.MoreButton
      data-slot="scheduler-more-button"
      class={cn(schedulerMoreButtonClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerAgenda(props: SchedulerAgendaProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Agenda
      data-slot="scheduler-agenda"
      class={cn(schedulerAgendaClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerAgendaDay(props: SchedulerAgendaDayProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.AgendaDay
      data-slot="scheduler-agenda-day"
      class={cn(schedulerAgendaDayClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerAgendaHeading(props: SchedulerAgendaHeadingProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.AgendaHeading
      data-slot="scheduler-agenda-heading"
      class={cn(schedulerAgendaHeadingClassName, props.class)}
      {...rest}
    />
  )
}

function SchedulerEmpty(props: SchedulerEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <SchedulerPrimitive.Empty
      data-slot="scheduler-empty"
      class={cn(schedulerEmptyClassName, props.class)}
      {...rest}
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
