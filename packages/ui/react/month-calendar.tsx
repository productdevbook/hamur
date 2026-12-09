'use client'

import * as React from 'react'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-react/month-calendar'
import type { VariantProps } from 'class-variance-authority'
import {
  monthCalendarCaptionClassName,
  monthCalendarCellClassName,
  monthCalendarClassName,
  monthCalendarGridClassName,
  monthCalendarHeadingClassName,
  monthCalendarNavButtonClassName,
  monthCalendarNavClassName,
  monthCalendarNavIconClassName,
  monthCalendarPageClassName,
  monthCalendarPagesClassName,
  monthCalendarPeriodClassName,
  monthCalendarRowClassName,
  monthCalendarViewTriggerClassName,
} from '../styles/month-calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

type MonthCalendarContentProps = {
  /** How many years to draw: the `visibleYears` of the Root. */
  years?: number
  buttonVariant?: ButtonVariants['variant']
}

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). The header and
// the grids of the Root, shared by MonthRangeCalendar and the month pickers' calendars.
function MonthCalendarContent({ years = 1, buttonVariant = 'ghost' }: MonthCalendarContentProps) {
  return (
    <div data-slot="month-calendar-pages" className={monthCalendarPagesClassName}>
      <div data-slot="month-calendar-nav" className={monthCalendarNavClassName}>
        <MonthCalendarPrevButton variant={buttonVariant} />
        <MonthCalendarNextButton variant={buttonVariant} />
      </div>
      {Array.from({ length: years }, (_, offset) => (
        <div key={offset} data-slot="month-calendar-page" className={monthCalendarPageClassName}>
          <div data-slot="month-calendar-caption" className={monthCalendarCaptionClassName}>
            <MonthCalendarHeading offset={offset} />
            {offset === 0 ? <MonthCalendarViewTrigger /> : null}
          </div>
          <MonthCalendarMonthGrid offset={offset} />
          <MonthCalendarYearGrid offset={offset} />
        </div>
      ))}
    </div>
  )
}

type MonthCalendarProps<Multiple extends boolean | undefined = false> =
  MonthCalendarPrimitive.Root.Props<Multiple> & Pick<MonthCalendarContentProps, 'buttonVariant'>

function MonthCalendar<Multiple extends boolean | undefined = false>({
  className,
  children,
  buttonVariant,
  ...props
}: MonthCalendarProps<Multiple>) {
  return (
    <MonthCalendarPrimitive.Root
      data-slot="month-calendar"
      className={cn(monthCalendarClassName, className)}
      {...props}
    >
      {children ?? (
        <MonthCalendarContent years={props.visibleYears} buttonVariant={buttonVariant} />
      )}
    </MonthCalendarPrimitive.Root>
  )
}

/** A ghost button with lucide's ChevronLeft; Base UI names it. */
function MonthCalendarPrevButton({
  className,
  children,
  variant = 'ghost',
  ...props
}: MonthCalendarPrimitive.PrevButton.Props & Pick<ButtonVariants, 'variant'>) {
  return (
    <MonthCalendarPrimitive.PrevButton
      data-slot="month-calendar-prev-button"
      className={cn(buttonVariants({ variant }), monthCalendarNavButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={monthCalendarNavIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </MonthCalendarPrimitive.PrevButton>
  )
}

/** A ghost button with lucide's ChevronRight; Base UI names it. */
function MonthCalendarNextButton({
  className,
  children,
  variant = 'ghost',
  ...props
}: MonthCalendarPrimitive.NextButton.Props & Pick<ButtonVariants, 'variant'>) {
  return (
    <MonthCalendarPrimitive.NextButton
      data-slot="month-calendar-next-button"
      className={cn(buttonVariants({ variant }), monthCalendarNavButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={monthCalendarNavIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </MonthCalendarPrimitive.NextButton>
  )
}

function MonthCalendarHeading({ className, ...props }: MonthCalendarPrimitive.Heading.Props) {
  return (
    <MonthCalendarPrimitive.Heading
      data-slot="month-calendar-heading"
      className={cn(monthCalendarHeadingClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's ChevronDown, turned over while the year grid shows. */
function MonthCalendarViewTrigger({
  className,
  children,
  ...props
}: MonthCalendarPrimitive.ViewTrigger.Props) {
  return (
    <MonthCalendarPrimitive.ViewTrigger
      data-slot="month-calendar-view-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        monthCalendarViewTriggerClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </MonthCalendarPrimitive.ViewTrigger>
  )
}

/** Without children it draws the twelve months, styled, in rows of the Root's `columns`. */
function MonthCalendarMonthGrid({
  className,
  children,
  ...props
}: MonthCalendarPrimitive.MonthGrid.Props) {
  return (
    <MonthCalendarPrimitive.MonthGrid
      data-slot="month-calendar-month-grid"
      className={cn(monthCalendarGridClassName, className)}
      {...props}
    >
      {children ??
        ((grid) => (
          <MonthCalendarGridBody>
            {grid.rows.map((row, index) => (
              <MonthCalendarGridRow key={index}>
                {row.map((entry) => (
                  <MonthCalendarCell key={entry.month} month={entry.month}>
                    <MonthCalendarMonth />
                  </MonthCalendarCell>
                ))}
              </MonthCalendarGridRow>
            ))}
          </MonthCalendarGridBody>
        ))}
    </MonthCalendarPrimitive.MonthGrid>
  )
}

/** Without children it draws the page of years, styled, in rows of the Root's `columns`. */
function MonthCalendarYearGrid({
  className,
  children,
  ...props
}: MonthCalendarPrimitive.YearGrid.Props) {
  return (
    <MonthCalendarPrimitive.YearGrid
      data-slot="month-calendar-year-grid"
      className={cn(monthCalendarGridClassName, className)}
      {...props}
    >
      {children ??
        ((grid) => (
          <MonthCalendarGridBody>
            {grid.rows.map((row, index) => (
              <MonthCalendarGridRow key={index}>
                {row.map((entry) => (
                  <MonthCalendarCell key={entry.year} year={entry.year}>
                    <MonthCalendarYear />
                  </MonthCalendarCell>
                ))}
              </MonthCalendarGridRow>
            ))}
          </MonthCalendarGridBody>
        ))}
    </MonthCalendarPrimitive.YearGrid>
  )
}

function MonthCalendarGridBody(props: MonthCalendarPrimitive.GridBody.Props) {
  return <MonthCalendarPrimitive.GridBody data-slot="month-calendar-grid-body" {...props} />
}

function MonthCalendarGridRow({ className, ...props }: MonthCalendarPrimitive.GridRow.Props) {
  return (
    <MonthCalendarPrimitive.GridRow
      data-slot="month-calendar-grid-row"
      className={cn(monthCalendarRowClassName, className)}
      {...props}
    />
  )
}

function MonthCalendarCell({ className, ...props }: MonthCalendarPrimitive.Cell.Props) {
  return (
    <MonthCalendarPrimitive.Cell
      data-slot="month-calendar-cell"
      className={cn(monthCalendarCellClassName, className)}
      {...props}
    />
  )
}

function MonthCalendarMonth({ className, ...props }: MonthCalendarPrimitive.Month.Props) {
  return (
    <MonthCalendarPrimitive.Month
      data-slot="month-calendar-month"
      className={cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, className)}
      {...props}
    />
  )
}

function MonthCalendarYear({ className, ...props }: MonthCalendarPrimitive.Year.Props) {
  return (
    <MonthCalendarPrimitive.Year
      data-slot="month-calendar-year"
      className={cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, className)}
      {...props}
    />
  )
}

export {
  MonthCalendar,
  MonthCalendarCell,
  MonthCalendarContent,
  MonthCalendarGridBody,
  MonthCalendarGridRow,
  MonthCalendarHeading,
  MonthCalendarMonth,
  MonthCalendarMonthGrid,
  MonthCalendarNextButton,
  MonthCalendarPrevButton,
  MonthCalendarViewTrigger,
  MonthCalendarYear,
  MonthCalendarYearGrid,
}
