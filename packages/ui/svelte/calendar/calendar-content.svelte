<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import { Calendar as CalendarPrimitive } from '@hamur/ui-svelte/calendar'
  import {
    calendarCaptionClassName,
    calendarCaptionHeadingClassName,
    calendarCellClassName,
    calendarGridClassName,
    calendarHeadingClassName,
    calendarMonthClassName,
    calendarMonthsClassName,
    calendarNavButtonClassName,
    calendarNavClassName,
    calendarNavIconClassName,
    calendarWeekClassName,
    calendarWeekdayClassName,
    calendarWeekdaysClassName,
  } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'
  import CalendarDayButton from './calendar-day-button.svelte'
  import CalendarMonthGrid from './calendar-month-grid.svelte'
  import CalendarViewTrigger from './calendar-view-trigger.svelte'
  import CalendarYearGrid from './calendar-year-grid.svelte'

  let {
    months = 1,
    buttonVariant = 'ghost',
    showOutsideDays = true,
    views = false,
  }: {
    months?: number
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
    showOutsideDays?: boolean
    /** Whether to draw the ViewTrigger and the month and year grids. */
    views?: boolean
  } = $props()

  const navClassName = $derived(
    cn(buttonVariants({ variant: buttonVariant }), calendarNavButtonClassName),
  )
</script>

<!-- lucide's chevrons, inline and hidden from assistive technology (10 · As built, BN-309). -->
<div data-slot="calendar-months" class={calendarMonthsClassName}>
  <div data-slot="calendar-nav" class={calendarNavClassName}>
    <CalendarPrimitive.PrevButton data-slot="calendar-prev-button" class={navClassName}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class={calendarNavIconClassName}
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </CalendarPrimitive.PrevButton>
    <CalendarPrimitive.NextButton data-slot="calendar-next-button" class={navClassName}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class={calendarNavIconClassName}
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </CalendarPrimitive.NextButton>
  </div>
  {#each Array.from({ length: months }, (_, offset) => offset) as offset (offset)}
    <div data-slot="calendar-month" class={calendarMonthClassName}>
      {#if views}
        <div data-slot="calendar-caption" class={calendarCaptionClassName}>
          <CalendarPrimitive.Heading
            {offset}
            data-slot="calendar-heading"
            class={calendarCaptionHeadingClassName}
          />
          {#if offset === 0}
            <CalendarViewTrigger />
          {/if}
        </div>
      {:else}
        <CalendarPrimitive.Heading
          {offset}
          data-slot="calendar-heading"
          class={calendarHeadingClassName}
        />
      {/if}
      <CalendarPrimitive.Grid {offset} data-slot="calendar-grid" class={calendarGridClassName}>
        {#snippet children(grid)}
          <CalendarPrimitive.GridHeader>
            <CalendarPrimitive.GridRow class={calendarWeekdaysClassName}>
              {#each grid.weekdays as weekday (weekday.index)}
                <CalendarPrimitive.HeaderCell
                  weekday={weekday.index}
                  data-slot="calendar-weekday"
                  class={calendarWeekdayClassName}
                />
              {/each}
            </CalendarPrimitive.GridRow>
          </CalendarPrimitive.GridHeader>
          <CalendarPrimitive.GridBody>
            {#each grid.weeks as week, index (index)}
              <CalendarPrimitive.GridRow class={calendarWeekClassName}>
                {#each week as day (day.date)}
                  <CalendarPrimitive.Cell
                    date={day.date}
                    data-slot="calendar-cell"
                    class={cn(
                      calendarCellClassName,
                      !showOutsideDays && day.outsideMonth && 'invisible',
                    )}
                  >
                    {#if showOutsideDays || !day.outsideMonth}
                      <CalendarDayButton />
                    {/if}
                  </CalendarPrimitive.Cell>
                {/each}
              </CalendarPrimitive.GridRow>
            {/each}
          </CalendarPrimitive.GridBody>
        {/snippet}
      </CalendarPrimitive.Grid>
      {#if views}
        <CalendarMonthGrid {offset} />
        <CalendarYearGrid {offset} />
      {/if}
    </div>
  {/each}
</div>
