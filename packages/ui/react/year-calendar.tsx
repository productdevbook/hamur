'use client'

import * as React from 'react'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-react/year-calendar'
import type { VariantProps } from 'class-variance-authority'
import {
  yearCalendarCellClassName,
  yearCalendarClassName,
  yearCalendarGridClassName,
  yearCalendarHeadingClassName,
  yearCalendarNavButtonClassName,
  yearCalendarNavClassName,
  yearCalendarNavIconClassName,
  yearCalendarPageClassName,
  yearCalendarRowClassName,
  yearCalendarYearClassName,
} from '../styles/year-calendar.ts'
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

type YearCalendarContentProps = {
  buttonVariant?: ButtonVariants['variant']
}

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). The header and
// the grid of the Root, shared by YearRangeCalendar and the year pickers' calendars.
function YearCalendarContent({ buttonVariant = 'ghost' }: YearCalendarContentProps) {
  return (
    <div data-slot="year-calendar-page" className={yearCalendarPageClassName}>
      <div data-slot="year-calendar-nav" className={yearCalendarNavClassName}>
        <YearCalendarPrevButton variant={buttonVariant} />
        <YearCalendarNextButton variant={buttonVariant} />
      </div>
      <YearCalendarHeading />
      <YearCalendarYearGrid />
    </div>
  )
}

type YearCalendarProps<Multiple extends boolean | undefined = false> =
  YearCalendarPrimitive.Root.Props<Multiple> & YearCalendarContentProps

function YearCalendar<Multiple extends boolean | undefined = false>({
  className,
  children,
  buttonVariant,
  ...props
}: YearCalendarProps<Multiple>) {
  return (
    <YearCalendarPrimitive.Root
      data-slot="year-calendar"
      className={cn(yearCalendarClassName, className)}
      {...props}
    >
      {children ?? <YearCalendarContent buttonVariant={buttonVariant} />}
    </YearCalendarPrimitive.Root>
  )
}

/** A ghost button with lucide's ChevronLeft; Base UI names it. */
function YearCalendarPrevButton({
  className,
  children,
  variant = 'ghost',
  ...props
}: YearCalendarPrimitive.PrevButton.Props & Pick<ButtonVariants, 'variant'>) {
  return (
    <YearCalendarPrimitive.PrevButton
      data-slot="year-calendar-prev-button"
      className={cn(buttonVariants({ variant }), yearCalendarNavButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={yearCalendarNavIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </YearCalendarPrimitive.PrevButton>
  )
}

/** A ghost button with lucide's ChevronRight; Base UI names it. */
function YearCalendarNextButton({
  className,
  children,
  variant = 'ghost',
  ...props
}: YearCalendarPrimitive.NextButton.Props & Pick<ButtonVariants, 'variant'>) {
  return (
    <YearCalendarPrimitive.NextButton
      data-slot="year-calendar-next-button"
      className={cn(buttonVariants({ variant }), yearCalendarNavButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={yearCalendarNavIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </YearCalendarPrimitive.NextButton>
  )
}

function YearCalendarHeading({ className, ...props }: YearCalendarPrimitive.Heading.Props) {
  return (
    <YearCalendarPrimitive.Heading
      data-slot="year-calendar-heading"
      className={cn(yearCalendarHeadingClassName, className)}
      {...props}
    />
  )
}

/** Without children it draws the page of years, styled, in rows of the Root's `columns`. */
function YearCalendarYearGrid({
  className,
  children,
  ...props
}: YearCalendarPrimitive.YearGrid.Props) {
  return (
    <YearCalendarPrimitive.YearGrid
      data-slot="year-calendar-year-grid"
      className={cn(yearCalendarGridClassName, className)}
      {...props}
    >
      {children ??
        ((grid) => (
          <YearCalendarGridBody>
            {grid.rows.map((row, index) => (
              <YearCalendarGridRow key={index}>
                {row.map((entry) => (
                  <YearCalendarCell key={entry.year} year={entry.year}>
                    <YearCalendarYear />
                  </YearCalendarCell>
                ))}
              </YearCalendarGridRow>
            ))}
          </YearCalendarGridBody>
        ))}
    </YearCalendarPrimitive.YearGrid>
  )
}

function YearCalendarGridBody(props: YearCalendarPrimitive.GridBody.Props) {
  return <YearCalendarPrimitive.GridBody data-slot="year-calendar-grid-body" {...props} />
}

function YearCalendarGridRow({ className, ...props }: YearCalendarPrimitive.GridRow.Props) {
  return (
    <YearCalendarPrimitive.GridRow
      data-slot="year-calendar-grid-row"
      className={cn(yearCalendarRowClassName, className)}
      {...props}
    />
  )
}

function YearCalendarCell({ className, ...props }: YearCalendarPrimitive.Cell.Props) {
  return (
    <YearCalendarPrimitive.Cell
      data-slot="year-calendar-cell"
      className={cn(yearCalendarCellClassName, className)}
      {...props}
    />
  )
}

function YearCalendarYear({ className, ...props }: YearCalendarPrimitive.Year.Props) {
  return (
    <YearCalendarPrimitive.Year
      data-slot="year-calendar-year"
      className={cn(buttonVariants({ variant: 'ghost' }), yearCalendarYearClassName, className)}
      {...props}
    />
  )
}

export {
  YearCalendar,
  YearCalendarCell,
  YearCalendarContent,
  YearCalendarGridBody,
  YearCalendarGridRow,
  YearCalendarHeading,
  YearCalendarNextButton,
  YearCalendarPrevButton,
  YearCalendarYear,
  YearCalendarYearGrid,
}
