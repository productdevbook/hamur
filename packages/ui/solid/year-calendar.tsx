import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-solid/year-calendar'
import type {
  CalendarCellProps,
  CalendarGridBodyProps,
  CalendarGridRowProps,
  CalendarHeadingProps,
  CalendarNextButtonProps,
  CalendarPrevButtonProps,
  CalendarYearGridProps,
  CalendarYearProps,
  YearCalendarRootProps,
} from '@hamur/ui-solid/year-calendar'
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

type YearCalendarContentProps = {
  buttonVariant?: ButtonVariants['variant']
}

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). The header and
// the grid of the Root, shared by YearRangeCalendar and the year pickers' calendars.
function YearCalendarContent(props: YearCalendarContentProps) {
  return (
    <div data-slot="year-calendar-page" class={yearCalendarPageClassName}>
      <div data-slot="year-calendar-nav" class={yearCalendarNavClassName}>
        <YearCalendarPrevButton variant={props.buttonVariant} />
        <YearCalendarNextButton variant={props.buttonVariant} />
      </div>
      <YearCalendarHeading />
      <YearCalendarYearGrid />
    </div>
  )
}

function YearCalendar(props: YearCalendarRootProps & YearCalendarContentProps) {
  const rest = omit(props, 'class', 'children', 'buttonVariant')
  return (
    <YearCalendarPrimitive.Root
      data-slot="year-calendar"
      class={cn(yearCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? <YearCalendarContent buttonVariant={props.buttonVariant} />}
    </YearCalendarPrimitive.Root>
  )
}

/** A ghost button with lucide's ChevronLeft; Base UI names it. */
function YearCalendarPrevButton(props: CalendarPrevButtonProps & Pick<ButtonVariants, 'variant'>) {
  const rest = omit(props, 'class', 'children', 'variant')
  return (
    <YearCalendarPrimitive.PrevButton
      data-slot="year-calendar-prev-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost' }),
        yearCalendarNavButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={yearCalendarNavIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </YearCalendarPrimitive.PrevButton>
  )
}

/** A ghost button with lucide's ChevronRight; Base UI names it. */
function YearCalendarNextButton(props: CalendarNextButtonProps & Pick<ButtonVariants, 'variant'>) {
  const rest = omit(props, 'class', 'children', 'variant')
  return (
    <YearCalendarPrimitive.NextButton
      data-slot="year-calendar-next-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost' }),
        yearCalendarNavButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={yearCalendarNavIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </YearCalendarPrimitive.NextButton>
  )
}

function YearCalendarHeading(props: CalendarHeadingProps) {
  const rest = omit(props, 'class')
  return (
    <YearCalendarPrimitive.Heading
      data-slot="year-calendar-heading"
      class={cn(yearCalendarHeadingClassName, props.class)}
      {...rest}
    />
  )
}

/** Without children it draws the page of years, styled, in rows of the Root's `columns`. */
function YearCalendarYearGrid(props: CalendarYearGridProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearCalendarPrimitive.YearGrid
      data-slot="year-calendar-year-grid"
      class={cn(yearCalendarGridClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((grid) => (
          <YearCalendarGridBody>
            <For each={grid.rows}>
              {(row) => (
                <YearCalendarGridRow>
                  <For each={row}>
                    {(entry) => (
                      <YearCalendarCell year={entry.year}>
                        <YearCalendarYear />
                      </YearCalendarCell>
                    )}
                  </For>
                </YearCalendarGridRow>
              )}
            </For>
          </YearCalendarGridBody>
        ))}
    </YearCalendarPrimitive.YearGrid>
  )
}

function YearCalendarGridBody(props: CalendarGridBodyProps) {
  return <YearCalendarPrimitive.GridBody data-slot="year-calendar-grid-body" {...props} />
}

function YearCalendarGridRow(props: CalendarGridRowProps) {
  const rest = omit(props, 'class')
  return (
    <YearCalendarPrimitive.GridRow
      data-slot="year-calendar-grid-row"
      class={cn(yearCalendarRowClassName, props.class)}
      {...rest}
    />
  )
}

function YearCalendarCell(props: CalendarCellProps) {
  const rest = omit(props, 'class')
  return (
    <YearCalendarPrimitive.Cell
      data-slot="year-calendar-cell"
      class={cn(yearCalendarCellClassName, props.class)}
      {...rest}
    />
  )
}

function YearCalendarYear(props: CalendarYearProps) {
  const rest = omit(props, 'class')
  return (
    <YearCalendarPrimitive.Year
      data-slot="year-calendar-year"
      class={cn(buttonVariants({ variant: 'ghost' }), yearCalendarYearClassName, props.class)}
      {...rest}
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
