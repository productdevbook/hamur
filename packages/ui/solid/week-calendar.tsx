import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-solid/week-calendar'
import type {
  WeekCalendarCellProps,
  WeekCalendarDayProps,
  WeekCalendarGridBodyProps,
  WeekCalendarGridHeaderProps,
  WeekCalendarGridProps,
  WeekCalendarGridRowProps,
  WeekCalendarHeaderCellProps,
  WeekCalendarHeadingProps,
  WeekCalendarNextButtonProps,
  WeekCalendarPrevButtonProps,
  WeekCalendarRootProps,
  WeekCalendarRowProps,
  WeekCalendarWeekNumberHeaderCellProps,
  WeekCalendarWeekNumberProps,
} from '@hamur/ui-solid/week-calendar'
import {
  weekCalendarCellClassName,
  weekCalendarClassName,
  weekCalendarDayClassName,
  weekCalendarGridClassName,
  weekCalendarHeadingClassName,
  weekCalendarMonthClassName,
  weekCalendarMonthsClassName,
  weekCalendarNavButtonClassName,
  weekCalendarNavClassName,
  weekCalendarNavIconClassName,
  weekCalendarRowClassName,
  weekCalendarWeekNumberClassName,
  weekCalendarWeekNumberHeaderCellClassName,
  weekCalendarWeekdayClassName,
  weekCalendarWeekdaysClassName,
} from '../styles/week-calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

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

function WeekCalendar(props: WeekCalendarRootProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <WeekCalendarPrimitive.Root
      data-slot="week-calendar"
      class={cn(weekCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? <WeekCalendarContent />}
    </WeekCalendarPrimitive.Root>
  )
}

function WeekCalendarContent() {
  return (
    <div data-slot="week-calendar-months" class={weekCalendarMonthsClassName}>
      <div data-slot="week-calendar-nav" class={weekCalendarNavClassName}>
        <WeekCalendarPrevButton />
        <WeekCalendarNextButton />
      </div>
      <div data-slot="week-calendar-month" class={weekCalendarMonthClassName}>
        <WeekCalendarHeading />
        <WeekCalendarGrid>
          {(grid) => (
            <>
              <WeekCalendarGridHeader>
                <WeekCalendarGridRow class={weekCalendarWeekdaysClassName}>
                  <WeekCalendarWeekNumberHeaderCell />
                  <For each={grid.weekdays}>
                    {(weekday) => <WeekCalendarHeaderCell weekday={weekday.index} />}
                  </For>
                </WeekCalendarGridRow>
              </WeekCalendarGridHeader>
              <WeekCalendarGridBody>
                <For each={grid.weeks}>
                  {(row) => (
                    <WeekCalendarRow value={row.week.start}>
                      <WeekCalendarWeekNumber />
                      <For each={row.days}>
                        {(day) => (
                          <WeekCalendarCell date={day.date}>
                            <WeekCalendarDay />
                          </WeekCalendarCell>
                        )}
                      </For>
                    </WeekCalendarRow>
                  )}
                </For>
              </WeekCalendarGridBody>
            </>
          )}
        </WeekCalendarGrid>
      </div>
    </div>
  )
}

function WeekCalendarPrevButton(props: WeekCalendarPrevButtonProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <WeekCalendarPrimitive.PrevButton
      data-slot="week-calendar-prev-button"
      class={cn(buttonVariants({ variant: 'ghost' }), weekCalendarNavButtonClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={weekCalendarNavIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </WeekCalendarPrimitive.PrevButton>
  )
}

function WeekCalendarNextButton(props: WeekCalendarNextButtonProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <WeekCalendarPrimitive.NextButton
      data-slot="week-calendar-next-button"
      class={cn(buttonVariants({ variant: 'ghost' }), weekCalendarNavButtonClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={weekCalendarNavIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </WeekCalendarPrimitive.NextButton>
  )
}

function WeekCalendarHeading(props: WeekCalendarHeadingProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.Heading
      data-slot="week-calendar-heading"
      class={cn(weekCalendarHeadingClassName, props.class)}
      {...rest}
    />
  )
}

function WeekCalendarGrid(props: WeekCalendarGridProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.Grid
      data-slot="week-calendar-grid"
      class={cn(weekCalendarGridClassName, props.class)}
      {...rest}
    />
  )
}

function WeekCalendarGridHeader(props: WeekCalendarGridHeaderProps) {
  return <WeekCalendarPrimitive.GridHeader data-slot="week-calendar-grid-header" {...props} />
}

function WeekCalendarGridBody(props: WeekCalendarGridBodyProps) {
  return <WeekCalendarPrimitive.GridBody data-slot="week-calendar-grid-body" {...props} />
}

function WeekCalendarGridRow(props: WeekCalendarGridRowProps) {
  return <WeekCalendarPrimitive.GridRow data-slot="week-calendar-grid-row" {...props} />
}

function WeekCalendarWeekNumberHeaderCell(props: WeekCalendarWeekNumberHeaderCellProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <WeekCalendarPrimitive.WeekNumberHeaderCell
      data-slot="week-calendar-week-number-header-cell"
      class={cn(weekCalendarWeekNumberHeaderCellClassName, props.class)}
      {...rest}
    >
      {props.children ?? 'Wk'}
    </WeekCalendarPrimitive.WeekNumberHeaderCell>
  )
}

function WeekCalendarHeaderCell(props: WeekCalendarHeaderCellProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.HeaderCell
      data-slot="week-calendar-weekday"
      class={cn(weekCalendarWeekdayClassName, props.class)}
      {...rest}
    />
  )
}

function WeekCalendarRow(props: WeekCalendarRowProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.Row
      data-slot="week-calendar-row"
      class={cn(weekCalendarRowClassName, props.class)}
      {...rest}
    />
  )
}

function WeekCalendarWeekNumber(props: WeekCalendarWeekNumberProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.WeekNumber
      data-slot="week-calendar-week-number"
      class={cn(weekCalendarWeekNumberClassName, props.class)}
      {...rest}
    />
  )
}

function WeekCalendarCell(props: WeekCalendarCellProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.Cell
      data-slot="week-calendar-cell"
      class={cn(weekCalendarCellClassName, props.class)}
      {...rest}
    />
  )
}

function WeekCalendarDay(props: WeekCalendarDayProps) {
  const rest = omit(props, 'class')
  return (
    <WeekCalendarPrimitive.Day
      data-slot="week-calendar-day"
      class={cn(weekCalendarDayClassName, props.class)}
      {...rest}
    />
  )
}

export {
  WeekCalendar,
  WeekCalendarCell,
  WeekCalendarContent,
  WeekCalendarDay,
  WeekCalendarGrid,
  WeekCalendarGridBody,
  WeekCalendarGridHeader,
  WeekCalendarGridRow,
  WeekCalendarHeaderCell,
  WeekCalendarHeading,
  WeekCalendarNextButton,
  WeekCalendarPrevButton,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarWeekNumberHeaderCell,
}
