'use client'

import * as React from 'react'
import { Calendar as CalendarPrimitive } from '@hamur/ui-react/calendar'
import type { VariantProps } from 'class-variance-authority'
import {
  calendarCaptionClassName,
  calendarCaptionHeadingClassName,
  calendarCellClassName,
  calendarClassName,
  calendarDayClassName,
  calendarGridClassName,
  calendarHeadingClassName,
  calendarMonthClassName,
  calendarMonthsClassName,
  calendarNavButtonClassName,
  calendarNavClassName,
  calendarNavIconClassName,
  calendarPeriodCellClassName,
  calendarPeriodClassName,
  calendarPeriodRowClassName,
  calendarViewTriggerClassName,
  calendarWeekClassName,
  calendarWeekdayClassName,
  calendarWeekdaysClassName,
} from '../styles/calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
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

type CalendarContentProps = {
  /** How many months to draw: the `visibleMonths` of the Root. */
  months?: number
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
  showOutsideDays?: boolean
  /** Whether to draw the ViewTrigger and the month and year grids. */
  views?: boolean
}

// The header and the grids of the Root, shared by Calendar, RangeCalendar and the pickers' calendars.
function CalendarContent({
  months = 1,
  buttonVariant = 'ghost',
  showOutsideDays = true,
  views = false,
}: CalendarContentProps) {
  const navClassName = cn(buttonVariants({ variant: buttonVariant }), calendarNavButtonClassName)
  return (
    <div data-slot="calendar-months" className={calendarMonthsClassName}>
      <div data-slot="calendar-nav" className={calendarNavClassName}>
        <CalendarPrimitive.PrevButton data-slot="calendar-prev-button" className={navClassName}>
          <SvgIcon className={calendarNavIconClassName}>
            <path d="m15 18-6-6 6-6" />
          </SvgIcon>
        </CalendarPrimitive.PrevButton>
        <CalendarPrimitive.NextButton data-slot="calendar-next-button" className={navClassName}>
          <SvgIcon className={calendarNavIconClassName}>
            <path d="m9 18 6-6-6-6" />
          </SvgIcon>
        </CalendarPrimitive.NextButton>
      </div>
      {Array.from({ length: months }, (_, offset) => (
        <div key={offset} data-slot="calendar-month" className={calendarMonthClassName}>
          {views ? (
            <div data-slot="calendar-caption" className={calendarCaptionClassName}>
              <CalendarPrimitive.Heading
                offset={offset}
                data-slot="calendar-heading"
                className={calendarCaptionHeadingClassName}
              />
              {offset === 0 ? <CalendarViewTrigger /> : null}
            </div>
          ) : (
            <CalendarPrimitive.Heading
              offset={offset}
              data-slot="calendar-heading"
              className={calendarHeadingClassName}
            />
          )}
          <CalendarPrimitive.Grid
            offset={offset}
            data-slot="calendar-grid"
            className={calendarGridClassName}
          >
            {(grid) => (
              <>
                <CalendarPrimitive.GridHeader>
                  <CalendarPrimitive.GridRow className={calendarWeekdaysClassName}>
                    {grid.weekdays.map((weekday) => (
                      <CalendarPrimitive.HeaderCell
                        key={weekday.index}
                        weekday={weekday.index}
                        data-slot="calendar-weekday"
                        className={calendarWeekdayClassName}
                      />
                    ))}
                  </CalendarPrimitive.GridRow>
                </CalendarPrimitive.GridHeader>
                <CalendarPrimitive.GridBody>
                  {grid.weeks.map((week, index) => (
                    <CalendarPrimitive.GridRow key={index} className={calendarWeekClassName}>
                      {week.map((day) => (
                        <CalendarPrimitive.Cell
                          key={day.date}
                          date={day.date}
                          data-slot="calendar-cell"
                          className={cn(
                            calendarCellClassName,
                            !showOutsideDays && day.outsideMonth && 'invisible',
                          )}
                        >
                          {showOutsideDays || !day.outsideMonth ? <CalendarDayButton /> : null}
                        </CalendarPrimitive.Cell>
                      ))}
                    </CalendarPrimitive.GridRow>
                  ))}
                </CalendarPrimitive.GridBody>
              </>
            )}
          </CalendarPrimitive.Grid>
          {views ? <CalendarMonthGrid offset={offset} /> : null}
          {views ? <CalendarYearGrid offset={offset} /> : null}
        </div>
      ))}
    </div>
  )
}

type CalendarProps<Multiple extends boolean | undefined = false> =
  CalendarPrimitive.Root.Props<Multiple> &
    Pick<CalendarContentProps, 'buttonVariant' | 'showOutsideDays'>

function Calendar<Multiple extends boolean | undefined = false>({
  className,
  children,
  buttonVariant,
  showOutsideDays,
  ...props
}: CalendarProps<Multiple>) {
  return (
    <CalendarPrimitive.Root
      data-slot="calendar"
      className={cn(calendarClassName, className)}
      {...props}
    >
      {children ?? (
        <CalendarContent
          months={props.visibleMonths}
          buttonVariant={buttonVariant}
          showOutsideDays={showOutsideDays}
          views={props.views !== undefined}
        />
      )}
    </CalendarPrimitive.Root>
  )
}

function CalendarDayButton({ className, ...props }: CalendarPrimitive.Day.Props) {
  return (
    <CalendarPrimitive.Day
      data-slot="calendar-day"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        calendarDayClassName,
        className,
      )}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's ChevronDown, turned over while a month or year grid shows. */
function CalendarViewTrigger({
  className,
  children,
  ...props
}: CalendarPrimitive.ViewTrigger.Props) {
  return (
    <CalendarPrimitive.ViewTrigger
      data-slot="calendar-view-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        calendarViewTriggerClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </CalendarPrimitive.ViewTrigger>
  )
}

/** Without children it draws every month of the year, styled, in rows of the Root's `columns`. */
function CalendarMonthGrid({ className, children, ...props }: CalendarPrimitive.MonthGrid.Props) {
  return (
    <CalendarPrimitive.MonthGrid
      data-slot="calendar-month-grid"
      className={cn(calendarGridClassName, className)}
      {...props}
    >
      {children ??
        ((grid) => (
          <CalendarPrimitive.GridBody>
            {grid.rows.map((row, index) => (
              <CalendarPrimitive.GridRow key={index} className={calendarPeriodRowClassName}>
                {row.map((entry) => (
                  <CalendarPrimitive.Cell
                    key={entry.month}
                    month={entry.month}
                    data-slot="calendar-month-cell"
                    className={calendarPeriodCellClassName}
                  >
                    <CalendarMonth />
                  </CalendarPrimitive.Cell>
                ))}
              </CalendarPrimitive.GridRow>
            ))}
          </CalendarPrimitive.GridBody>
        ))}
    </CalendarPrimitive.MonthGrid>
  )
}

/** Without children it draws the page of years, styled, in rows of the Root's `columns`. */
function CalendarYearGrid({ className, children, ...props }: CalendarPrimitive.YearGrid.Props) {
  return (
    <CalendarPrimitive.YearGrid
      data-slot="calendar-year-grid"
      className={cn(calendarGridClassName, className)}
      {...props}
    >
      {children ??
        ((grid) => (
          <CalendarPrimitive.GridBody>
            {grid.rows.map((row, index) => (
              <CalendarPrimitive.GridRow key={index} className={calendarPeriodRowClassName}>
                {row.map((entry) => (
                  <CalendarPrimitive.Cell
                    key={entry.year}
                    year={entry.year}
                    data-slot="calendar-year-cell"
                    className={calendarPeriodCellClassName}
                  >
                    <CalendarYear />
                  </CalendarPrimitive.Cell>
                ))}
              </CalendarPrimitive.GridRow>
            ))}
          </CalendarPrimitive.GridBody>
        ))}
    </CalendarPrimitive.YearGrid>
  )
}

function CalendarMonth({ className, ...props }: CalendarPrimitive.Month.Props) {
  return (
    <CalendarPrimitive.Month
      data-slot="calendar-month-label"
      className={cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, className)}
      {...props}
    />
  )
}

function CalendarYear({ className, ...props }: CalendarPrimitive.Year.Props) {
  return (
    <CalendarPrimitive.Year
      data-slot="calendar-year-label"
      className={cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, className)}
      {...props}
    />
  )
}

export {
  Calendar,
  CalendarContent,
  CalendarDayButton,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
}
