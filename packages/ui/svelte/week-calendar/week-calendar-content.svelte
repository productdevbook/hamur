<script lang="ts">
  import {
    weekCalendarMonthClassName,
    weekCalendarMonthsClassName,
    weekCalendarNavClassName,
    weekCalendarWeekdaysClassName,
  } from '../../styles/week-calendar.ts'
  import WeekCalendarCell from './week-calendar-cell.svelte'
  import WeekCalendarDay from './week-calendar-day.svelte'
  import WeekCalendarGridBody from './week-calendar-grid-body.svelte'
  import WeekCalendarGridHeader from './week-calendar-grid-header.svelte'
  import WeekCalendarGridRow from './week-calendar-grid-row.svelte'
  import WeekCalendarGrid from './week-calendar-grid.svelte'
  import WeekCalendarHeaderCell from './week-calendar-header-cell.svelte'
  import WeekCalendarHeading from './week-calendar-heading.svelte'
  import WeekCalendarNextButton from './week-calendar-next-button.svelte'
  import WeekCalendarPrevButton from './week-calendar-prev-button.svelte'
  import WeekCalendarRow from './week-calendar-row.svelte'
  import WeekCalendarWeekNumberHeaderCell from './week-calendar-week-number-header-cell.svelte'
  import WeekCalendarWeekNumber from './week-calendar-week-number.svelte'
</script>

<div data-slot="week-calendar-months" class={weekCalendarMonthsClassName}>
  <div data-slot="week-calendar-nav" class={weekCalendarNavClassName}>
    <WeekCalendarPrevButton />
    <WeekCalendarNextButton />
  </div>
  <div data-slot="week-calendar-month" class={weekCalendarMonthClassName}>
    <WeekCalendarHeading />
    <WeekCalendarGrid>
      {#snippet children(grid)}
        <WeekCalendarGridHeader>
          <WeekCalendarGridRow class={weekCalendarWeekdaysClassName}>
            <WeekCalendarWeekNumberHeaderCell />
            {#each grid.weekdays as weekday (weekday.index)}
              <WeekCalendarHeaderCell weekday={weekday.index} />
            {/each}
          </WeekCalendarGridRow>
        </WeekCalendarGridHeader>
        <WeekCalendarGridBody>
          {#each grid.weeks as { week, days } (week.start)}
            <WeekCalendarRow value={week.start}>
              <WeekCalendarWeekNumber />
              {#each days as day (day.date)}
                <WeekCalendarCell date={day.date}>
                  <WeekCalendarDay />
                </WeekCalendarCell>
              {/each}
            </WeekCalendarRow>
          {/each}
        </WeekCalendarGridBody>
      {/snippet}
    </WeekCalendarGrid>
  </div>
</div>
