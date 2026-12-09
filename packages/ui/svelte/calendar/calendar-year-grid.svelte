<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarYearGridProps } from '@hamur/ui-svelte/calendar'
  import {
    calendarGridClassName,
    calendarPeriodCellClassName,
    calendarPeriodRowClassName,
  } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import CalendarYear from './calendar-year.svelte'

  // Without children it draws the page of years, styled, in rows of the Root's `columns`.
  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: CalendarYearGridProps & {
    class?: ClassValue
  } = $props()
</script>

<CalendarPrimitive.YearGrid
  bind:ref
  data-slot="calendar-year-grid"
  class={cn(calendarGridClassName, className)}
  {...restProps}
>
  {#snippet children(grid)}
    {#if content}
      {@render content(grid)}
    {:else}
      <CalendarPrimitive.GridBody>
        {#each grid.rows as row, index (index)}
          <CalendarPrimitive.GridRow class={calendarPeriodRowClassName}>
            {#each row as entry (entry.year)}
              <CalendarPrimitive.Cell
                year={entry.year}
                data-slot="calendar-year-cell"
                class={calendarPeriodCellClassName}
              >
                <CalendarYear />
              </CalendarPrimitive.Cell>
            {/each}
          </CalendarPrimitive.GridRow>
        {/each}
      </CalendarPrimitive.GridBody>
    {/if}
  {/snippet}
</CalendarPrimitive.YearGrid>
