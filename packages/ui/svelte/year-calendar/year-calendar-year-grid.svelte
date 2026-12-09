<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarYearGridProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarGridClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import YearCalendarCell from './year-calendar-cell.svelte'
  import YearCalendarGridBody from './year-calendar-grid-body.svelte'
  import YearCalendarGridRow from './year-calendar-grid-row.svelte'
  import YearCalendarYear from './year-calendar-year.svelte'

  // Without children it draws the page of years, styled, in rows of the Root's `columns`.
  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: YearCalendarYearGridProps & {
    class?: ClassValue
  } = $props()
</script>

<YearCalendarPrimitive.YearGrid
  bind:ref
  data-slot="year-calendar-year-grid"
  class={cn(yearCalendarGridClassName, className)}
  {...restProps}
>
  {#snippet children(grid)}
    {#if content}
      {@render content(grid)}
    {:else}
      <YearCalendarGridBody>
        {#each grid.rows as row, index (index)}
          <YearCalendarGridRow>
            {#each row as entry (entry.year)}
              <YearCalendarCell year={entry.year}>
                <YearCalendarYear />
              </YearCalendarCell>
            {/each}
          </YearCalendarGridRow>
        {/each}
      </YearCalendarGridBody>
    {/if}
  {/snippet}
</YearCalendarPrimitive.YearGrid>
