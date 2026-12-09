'use client'

import * as React from 'react'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-react/week-calendar'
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

function WeekCalendar({ className, children, ...props }: WeekCalendarPrimitive.Root.Props) {
  return (
    <WeekCalendarPrimitive.Root
      data-slot="week-calendar"
      className={cn(weekCalendarClassName, className)}
      {...props}
    >
      {children ?? <WeekCalendarContent />}
    </WeekCalendarPrimitive.Root>
  )
}

function WeekCalendarContent() {
  return (
    <div data-slot="week-calendar-months" className={weekCalendarMonthsClassName}>
      <div data-slot="week-calendar-nav" className={weekCalendarNavClassName}>
        <WeekCalendarPrevButton />
        <WeekCalendarNextButton />
      </div>
      <div data-slot="week-calendar-month" className={weekCalendarMonthClassName}>
        <WeekCalendarHeading />
        <WeekCalendarGrid>
          {(grid) => (
            <>
              <WeekCalendarGridHeader>
                <WeekCalendarGridRow className={weekCalendarWeekdaysClassName}>
                  <WeekCalendarWeekNumberHeaderCell />
                  {grid.weekdays.map((weekday) => (
                    <WeekCalendarHeaderCell key={weekday.index} weekday={weekday.index} />
                  ))}
                </WeekCalendarGridRow>
              </WeekCalendarGridHeader>
              <WeekCalendarGridBody>
                {grid.weeks.map(({ week, days }) => (
                  <WeekCalendarRow key={week.start} value={week.start}>
                    <WeekCalendarWeekNumber />
                    {days.map((day) => (
                      <WeekCalendarCell key={day.date} date={day.date}>
                        <WeekCalendarDay />
                      </WeekCalendarCell>
                    ))}
                  </WeekCalendarRow>
                ))}
              </WeekCalendarGridBody>
            </>
          )}
        </WeekCalendarGrid>
      </div>
    </div>
  )
}

function WeekCalendarPrevButton({
  className,
  children,
  ...props
}: WeekCalendarPrimitive.PrevButton.Props) {
  return (
    <WeekCalendarPrimitive.PrevButton
      data-slot="week-calendar-prev-button"
      className={cn(
        buttonVariants({ variant: 'ghost' }),
        weekCalendarNavButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon className={weekCalendarNavIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </WeekCalendarPrimitive.PrevButton>
  )
}

function WeekCalendarNextButton({
  className,
  children,
  ...props
}: WeekCalendarPrimitive.NextButton.Props) {
  return (
    <WeekCalendarPrimitive.NextButton
      data-slot="week-calendar-next-button"
      className={cn(
        buttonVariants({ variant: 'ghost' }),
        weekCalendarNavButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon className={weekCalendarNavIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </WeekCalendarPrimitive.NextButton>
  )
}

function WeekCalendarHeading({ className, ...props }: WeekCalendarPrimitive.Heading.Props) {
  return (
    <WeekCalendarPrimitive.Heading
      data-slot="week-calendar-heading"
      className={cn(weekCalendarHeadingClassName, className)}
      {...props}
    />
  )
}

function WeekCalendarGrid({ className, ...props }: WeekCalendarPrimitive.Grid.Props) {
  return (
    <WeekCalendarPrimitive.Grid
      data-slot="week-calendar-grid"
      className={cn(weekCalendarGridClassName, className)}
      {...props}
    />
  )
}

function WeekCalendarGridHeader(props: WeekCalendarPrimitive.GridHeader.Props) {
  return <WeekCalendarPrimitive.GridHeader data-slot="week-calendar-grid-header" {...props} />
}

function WeekCalendarGridBody(props: WeekCalendarPrimitive.GridBody.Props) {
  return <WeekCalendarPrimitive.GridBody data-slot="week-calendar-grid-body" {...props} />
}

function WeekCalendarGridRow(props: WeekCalendarPrimitive.GridRow.Props) {
  return <WeekCalendarPrimitive.GridRow data-slot="week-calendar-grid-row" {...props} />
}

function WeekCalendarWeekNumberHeaderCell({
  className,
  children,
  ...props
}: WeekCalendarPrimitive.WeekNumberHeaderCell.Props) {
  return (
    <WeekCalendarPrimitive.WeekNumberHeaderCell
      data-slot="week-calendar-week-number-header-cell"
      className={cn(weekCalendarWeekNumberHeaderCellClassName, className)}
      {...props}
    >
      {children ?? 'Wk'}
    </WeekCalendarPrimitive.WeekNumberHeaderCell>
  )
}

function WeekCalendarHeaderCell({ className, ...props }: WeekCalendarPrimitive.HeaderCell.Props) {
  return (
    <WeekCalendarPrimitive.HeaderCell
      data-slot="week-calendar-weekday"
      className={cn(weekCalendarWeekdayClassName, className)}
      {...props}
    />
  )
}

function WeekCalendarRow({ className, ...props }: WeekCalendarPrimitive.Row.Props) {
  return (
    <WeekCalendarPrimitive.Row
      data-slot="week-calendar-row"
      className={cn(weekCalendarRowClassName, className)}
      {...props}
    />
  )
}

function WeekCalendarWeekNumber({ className, ...props }: WeekCalendarPrimitive.WeekNumber.Props) {
  return (
    <WeekCalendarPrimitive.WeekNumber
      data-slot="week-calendar-week-number"
      className={cn(weekCalendarWeekNumberClassName, className)}
      {...props}
    />
  )
}

function WeekCalendarCell({ className, ...props }: WeekCalendarPrimitive.Cell.Props) {
  return (
    <WeekCalendarPrimitive.Cell
      data-slot="week-calendar-cell"
      className={cn(weekCalendarCellClassName, className)}
      {...props}
    />
  )
}

function WeekCalendarDay({ className, ...props }: WeekCalendarPrimitive.Day.Props) {
  return (
    <WeekCalendarPrimitive.Day
      data-slot="week-calendar-day"
      className={cn(weekCalendarDayClassName, className)}
      {...props}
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
