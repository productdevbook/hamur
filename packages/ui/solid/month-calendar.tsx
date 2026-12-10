import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-solid/month-calendar'
import type {
  CalendarCellProps,
  CalendarGridBodyProps,
  CalendarGridRowProps,
  CalendarHeadingProps,
  CalendarMonthGridProps,
  CalendarMonthProps,
  CalendarNextButtonProps,
  CalendarPrevButtonProps,
  CalendarViewTriggerProps,
  CalendarYearGridProps,
  CalendarYearProps,
  MonthCalendarRootProps,
} from '@hamur/ui-solid/month-calendar'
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

type MonthCalendarContentProps = {
  /** How many years to draw: the `visibleYears` of the Root. */
  years?: number
  buttonVariant?: ButtonVariants['variant']
}

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). The header and
// the grids of the Root, shared by MonthRangeCalendar and the month pickers' calendars.
function MonthCalendarContent(props: MonthCalendarContentProps) {
  return (
    <div data-slot="month-calendar-pages" class={monthCalendarPagesClassName}>
      <div data-slot="month-calendar-nav" class={monthCalendarNavClassName}>
        <MonthCalendarPrevButton variant={props.buttonVariant} />
        <MonthCalendarNextButton variant={props.buttonVariant} />
      </div>
      <For each={Array.from({ length: props.years ?? 1 }, (_, index) => index)}>
        {(offset) => (
          <div data-slot="month-calendar-page" class={monthCalendarPageClassName}>
            <div data-slot="month-calendar-caption" class={monthCalendarCaptionClassName}>
              <MonthCalendarHeading offset={offset} />
              {offset === 0 ? <MonthCalendarViewTrigger /> : null}
            </div>
            <MonthCalendarMonthGrid offset={offset} />
            <MonthCalendarYearGrid offset={offset} />
          </div>
        )}
      </For>
    </div>
  )
}

function MonthCalendar(
  props: MonthCalendarRootProps & Pick<MonthCalendarContentProps, 'buttonVariant'>,
) {
  const rest = omit(props, 'class', 'children', 'buttonVariant')
  return (
    <MonthCalendarPrimitive.Root
      data-slot="month-calendar"
      class={cn(monthCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <MonthCalendarContent years={props.visibleYears} buttonVariant={props.buttonVariant} />
      )}
    </MonthCalendarPrimitive.Root>
  )
}

/** A ghost button with lucide's ChevronLeft; Base UI names it. */
function MonthCalendarPrevButton(props: CalendarPrevButtonProps & Pick<ButtonVariants, 'variant'>) {
  const rest = omit(props, 'class', 'children', 'variant')
  return (
    <MonthCalendarPrimitive.PrevButton
      data-slot="month-calendar-prev-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost' }),
        monthCalendarNavButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={monthCalendarNavIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </MonthCalendarPrimitive.PrevButton>
  )
}

/** A ghost button with lucide's ChevronRight; Base UI names it. */
function MonthCalendarNextButton(props: CalendarNextButtonProps & Pick<ButtonVariants, 'variant'>) {
  const rest = omit(props, 'class', 'children', 'variant')
  return (
    <MonthCalendarPrimitive.NextButton
      data-slot="month-calendar-next-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost' }),
        monthCalendarNavButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={monthCalendarNavIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </MonthCalendarPrimitive.NextButton>
  )
}

function MonthCalendarHeading(props: CalendarHeadingProps) {
  const rest = omit(props, 'class')
  return (
    <MonthCalendarPrimitive.Heading
      data-slot="month-calendar-heading"
      class={cn(monthCalendarHeadingClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's ChevronDown, turned over while the year grid shows. */
function MonthCalendarViewTrigger(props: CalendarViewTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthCalendarPrimitive.ViewTrigger
      data-slot="month-calendar-view-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        monthCalendarViewTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </MonthCalendarPrimitive.ViewTrigger>
  )
}

/** Without children it draws the twelve months, styled, in rows of the Root's `columns`. */
function MonthCalendarMonthGrid(props: CalendarMonthGridProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthCalendarPrimitive.MonthGrid
      data-slot="month-calendar-month-grid"
      class={cn(monthCalendarGridClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((grid) => (
          <MonthCalendarGridBody>
            <For each={grid.rows}>
              {(row) => (
                <MonthCalendarGridRow>
                  <For each={row}>
                    {(entry) => (
                      <MonthCalendarCell month={entry.month}>
                        <MonthCalendarMonth />
                      </MonthCalendarCell>
                    )}
                  </For>
                </MonthCalendarGridRow>
              )}
            </For>
          </MonthCalendarGridBody>
        ))}
    </MonthCalendarPrimitive.MonthGrid>
  )
}

/** Without children it draws the page of years, styled, in rows of the Root's `columns`. */
function MonthCalendarYearGrid(props: CalendarYearGridProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthCalendarPrimitive.YearGrid
      data-slot="month-calendar-year-grid"
      class={cn(monthCalendarGridClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((grid) => (
          <MonthCalendarGridBody>
            <For each={grid.rows}>
              {(row) => (
                <MonthCalendarGridRow>
                  <For each={row}>
                    {(entry) => (
                      <MonthCalendarCell year={entry.year}>
                        <MonthCalendarYear />
                      </MonthCalendarCell>
                    )}
                  </For>
                </MonthCalendarGridRow>
              )}
            </For>
          </MonthCalendarGridBody>
        ))}
    </MonthCalendarPrimitive.YearGrid>
  )
}

function MonthCalendarGridBody(props: CalendarGridBodyProps) {
  return <MonthCalendarPrimitive.GridBody data-slot="month-calendar-grid-body" {...props} />
}

function MonthCalendarGridRow(props: CalendarGridRowProps) {
  const rest = omit(props, 'class')
  return (
    <MonthCalendarPrimitive.GridRow
      data-slot="month-calendar-grid-row"
      class={cn(monthCalendarRowClassName, props.class)}
      {...rest}
    />
  )
}

function MonthCalendarCell(props: CalendarCellProps) {
  const rest = omit(props, 'class')
  return (
    <MonthCalendarPrimitive.Cell
      data-slot="month-calendar-cell"
      class={cn(monthCalendarCellClassName, props.class)}
      {...rest}
    />
  )
}

function MonthCalendarMonth(props: CalendarMonthProps) {
  const rest = omit(props, 'class')
  return (
    <MonthCalendarPrimitive.Month
      data-slot="month-calendar-month"
      class={cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, props.class)}
      {...rest}
    />
  )
}

function MonthCalendarYear(props: CalendarYearProps) {
  const rest = omit(props, 'class')
  return (
    <MonthCalendarPrimitive.Year
      data-slot="month-calendar-year"
      class={cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, props.class)}
      {...rest}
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
