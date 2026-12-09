<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import {
    monthCalendarCaptionClassName,
    monthCalendarNavClassName,
    monthCalendarPageClassName,
    monthCalendarPagesClassName,
  } from '../../styles/month-calendar.ts'
  import type { buttonVariants } from '../button'
  import MonthCalendarHeading from './month-calendar-heading.svelte'
  import MonthCalendarMonthGrid from './month-calendar-month-grid.svelte'
  import MonthCalendarNextButton from './month-calendar-next-button.svelte'
  import MonthCalendarPrevButton from './month-calendar-prev-button.svelte'
  import MonthCalendarViewTrigger from './month-calendar-view-trigger.svelte'
  import MonthCalendarYearGrid from './month-calendar-year-grid.svelte'

  // The header and the grids of the Root, shared by MonthRangeCalendar and the month pickers' calendars.
  let {
    years = 1,
    buttonVariant = 'ghost',
  }: {
    /** How many years to draw: the `visibleYears` of the Root. */
    years?: number
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
  } = $props()
</script>

<div data-slot="month-calendar-pages" class={monthCalendarPagesClassName}>
  <div data-slot="month-calendar-nav" class={monthCalendarNavClassName}>
    <MonthCalendarPrevButton variant={buttonVariant} />
    <MonthCalendarNextButton variant={buttonVariant} />
  </div>
  {#each Array.from({ length: years }, (_, offset) => offset) as offset (offset)}
    <div data-slot="month-calendar-page" class={monthCalendarPageClassName}>
      <div data-slot="month-calendar-caption" class={monthCalendarCaptionClassName}>
        <MonthCalendarHeading {offset} />
        {#if offset === 0}
          <MonthCalendarViewTrigger />
        {/if}
      </div>
      <MonthCalendarMonthGrid {offset} />
      <MonthCalendarYearGrid {offset} />
    </div>
  {/each}
</div>
