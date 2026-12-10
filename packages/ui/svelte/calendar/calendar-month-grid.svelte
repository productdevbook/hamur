<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarMonthGridProps } from '@hamur/ui-svelte/calendar'
  import {
    calendarGridClassName,
    calendarPeriodCellClassName,
    calendarPeriodRowClassName,
  } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import CalendarMonth from './calendar-month.svelte'

  // Without children it draws every month of the year, styled, in rows of the Root's `columns`.
  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: CalendarMonthGridProps & {
    class?: ClassValue
  } = $props()
</script>

<CalendarPrimitive.MonthGrid
  bind:ref
  data-slot="calendar-month-grid"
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
            {#each row as entry (entry.month)}
              <CalendarPrimitive.Cell
                month={entry.month}
                data-slot="calendar-month-cell"
                class={calendarPeriodCellClassName}
              >
                <CalendarMonth />
              </CalendarPrimitive.Cell>
            {/each}
          </CalendarPrimitive.GridRow>
        {/each}
      </CalendarPrimitive.GridBody>
    {/if}
  {/snippet}
</CalendarPrimitive.MonthGrid>
