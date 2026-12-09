<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarYearGridProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarGridClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import MonthCalendarCell from './month-calendar-cell.svelte'
  import MonthCalendarGridBody from './month-calendar-grid-body.svelte'
  import MonthCalendarGridRow from './month-calendar-grid-row.svelte'
  import MonthCalendarYear from './month-calendar-year.svelte'

  // Without children it draws the page of years, styled, in rows of the Root's `columns`.
  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: MonthCalendarYearGridProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.YearGrid
  bind:ref
  data-slot="month-calendar-year-grid"
  class={cn(monthCalendarGridClassName, className)}
  {...restProps}
>
  {#snippet children(grid)}
    {#if content}
      {@render content(grid)}
    {:else}
      <MonthCalendarGridBody>
        {#each grid.rows as row, index (index)}
          <MonthCalendarGridRow>
            {#each row as entry (entry.year)}
              <MonthCalendarCell year={entry.year}>
                <MonthCalendarYear />
              </MonthCalendarCell>
            {/each}
          </MonthCalendarGridRow>
        {/each}
      </MonthCalendarGridBody>
    {/if}
  {/snippet}
</MonthCalendarPrimitive.YearGrid>
