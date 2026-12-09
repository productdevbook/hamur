import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Calendar as CalendarPrimitive } from '@hamur/ui-solid/calendar'
import type {
  CalendarDayProps,
  CalendarMonthGridProps,
  CalendarMonthProps,
  CalendarRootProps,
  CalendarViewTriggerProps,
  CalendarYearGridProps,
  CalendarYearProps,
} from '@hamur/ui-solid/calendar'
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

type CalendarContentProps = {
  /** How many months to draw: the `visibleMonths` of the Root. */
  months?: number
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
  showOutsideDays?: boolean
  /** Whether to draw the ViewTrigger and the month and year grids. */
  views?: boolean
}

// The header and the grids of the Root, shared by Calendar, RangeCalendar and the pickers' calendars.
function CalendarContent(props: CalendarContentProps) {
  const navClassName = () =>
    cn(buttonVariants({ variant: props.buttonVariant ?? 'ghost' }), calendarNavButtonClassName)
  const showOutsideDays = () => props.showOutsideDays ?? true
  return (
    <div data-slot="calendar-months" class={calendarMonthsClassName}>
      <div data-slot="calendar-nav" class={calendarNavClassName}>
        <CalendarPrimitive.PrevButton data-slot="calendar-prev-button" class={navClassName()}>
          <SvgIcon class={calendarNavIconClassName}>
            <path d="m15 18-6-6 6-6" />
          </SvgIcon>
        </CalendarPrimitive.PrevButton>
        <CalendarPrimitive.NextButton data-slot="calendar-next-button" class={navClassName()}>
          <SvgIcon class={calendarNavIconClassName}>
            <path d="m9 18 6-6-6-6" />
          </SvgIcon>
        </CalendarPrimitive.NextButton>
      </div>
      <For each={Array.from({ length: props.months ?? 1 }, (_, index) => index)}>
        {(offset) => (
          <div data-slot="calendar-month" class={calendarMonthClassName}>
            {props.views ? (
              <div data-slot="calendar-caption" class={calendarCaptionClassName}>
                <CalendarPrimitive.Heading
                  offset={offset}
                  data-slot="calendar-heading"
                  class={calendarCaptionHeadingClassName}
                />
                {offset === 0 ? <CalendarViewTrigger /> : null}
              </div>
            ) : (
              <CalendarPrimitive.Heading
                offset={offset}
                data-slot="calendar-heading"
                class={calendarHeadingClassName}
              />
            )}
            <CalendarPrimitive.Grid
              offset={offset}
              data-slot="calendar-grid"
              class={calendarGridClassName}
            >
              {(grid) => (
                <>
                  <CalendarPrimitive.GridHeader>
                    <CalendarPrimitive.GridRow class={calendarWeekdaysClassName}>
                      <For each={grid.weekdays}>
                        {(weekday) => (
                          <CalendarPrimitive.HeaderCell
                            weekday={weekday.index}
                            data-slot="calendar-weekday"
                            class={calendarWeekdayClassName}
                          />
                        )}
                      </For>
                    </CalendarPrimitive.GridRow>
                  </CalendarPrimitive.GridHeader>
                  <CalendarPrimitive.GridBody>
                    <For each={grid.weeks}>
                      {(week) => (
                        <CalendarPrimitive.GridRow class={calendarWeekClassName}>
                          <For each={week}>
                            {(day) => (
                              <CalendarPrimitive.Cell
                                date={day.date}
                                data-slot="calendar-cell"
                                class={cn(
                                  calendarCellClassName,
                                  !showOutsideDays() && day.outsideMonth && 'invisible',
                                )}
                              >
                                {showOutsideDays() || !day.outsideMonth ? (
                                  <CalendarDayButton />
                                ) : null}
                              </CalendarPrimitive.Cell>
                            )}
                          </For>
                        </CalendarPrimitive.GridRow>
                      )}
                    </For>
                  </CalendarPrimitive.GridBody>
                </>
              )}
            </CalendarPrimitive.Grid>
            {props.views ? <CalendarMonthGrid offset={offset} /> : null}
            {props.views ? <CalendarYearGrid offset={offset} /> : null}
          </div>
        )}
      </For>
    </div>
  )
}

function Calendar(
  props: CalendarRootProps & Pick<CalendarContentProps, 'buttonVariant' | 'showOutsideDays'>,
) {
  const rest = omit(props, 'class', 'children', 'buttonVariant', 'showOutsideDays')
  return (
    <CalendarPrimitive.Root
      data-slot="calendar"
      class={cn(calendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <CalendarContent
          months={props.visibleMonths}
          buttonVariant={props.buttonVariant}
          showOutsideDays={props.showOutsideDays}
          views={props.views !== undefined}
        />
      )}
    </CalendarPrimitive.Root>
  )
}

function CalendarDayButton(props: CalendarDayProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarPrimitive.Day
      data-slot="calendar-day"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        calendarDayClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's ChevronDown, turned over while a month or year grid shows. */
function CalendarViewTrigger(props: CalendarViewTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <CalendarPrimitive.ViewTrigger
      data-slot="calendar-view-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        calendarViewTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </CalendarPrimitive.ViewTrigger>
  )
}

/** Without children it draws every month of the year, styled, in rows of the Root's `columns`. */
function CalendarMonthGrid(props: CalendarMonthGridProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <CalendarPrimitive.MonthGrid
      data-slot="calendar-month-grid"
      class={cn(calendarGridClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((grid) => (
          <CalendarPrimitive.GridBody>
            <For each={grid.rows}>
              {(row) => (
                <CalendarPrimitive.GridRow class={calendarPeriodRowClassName}>
                  <For each={row}>
                    {(entry) => (
                      <CalendarPrimitive.Cell
                        month={entry.month}
                        data-slot="calendar-month-cell"
                        class={calendarPeriodCellClassName}
                      >
                        <CalendarMonth />
                      </CalendarPrimitive.Cell>
                    )}
                  </For>
                </CalendarPrimitive.GridRow>
              )}
            </For>
          </CalendarPrimitive.GridBody>
        ))}
    </CalendarPrimitive.MonthGrid>
  )
}

/** Without children it draws the page of years, styled, in rows of the Root's `columns`. */
function CalendarYearGrid(props: CalendarYearGridProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <CalendarPrimitive.YearGrid
      data-slot="calendar-year-grid"
      class={cn(calendarGridClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((grid) => (
          <CalendarPrimitive.GridBody>
            <For each={grid.rows}>
              {(row) => (
                <CalendarPrimitive.GridRow class={calendarPeriodRowClassName}>
                  <For each={row}>
                    {(entry) => (
                      <CalendarPrimitive.Cell
                        year={entry.year}
                        data-slot="calendar-year-cell"
                        class={calendarPeriodCellClassName}
                      >
                        <CalendarYear />
                      </CalendarPrimitive.Cell>
                    )}
                  </For>
                </CalendarPrimitive.GridRow>
              )}
            </For>
          </CalendarPrimitive.GridBody>
        ))}
    </CalendarPrimitive.YearGrid>
  )
}

function CalendarMonth(props: CalendarMonthProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarPrimitive.Month
      data-slot="calendar-month-label"
      class={cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarYear(props: CalendarYearProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarPrimitive.Year
      data-slot="calendar-year-label"
      class={cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, props.class)}
      {...rest}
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
