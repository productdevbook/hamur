<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarWeekNumberHeaderCellProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarWeekNumberHeaderCellClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WeekCalendarWeekNumberHeaderCellProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.WeekNumberHeaderCell
  bind:ref
  data-slot="week-calendar-week-number-header-cell"
  class={cn(weekCalendarWeekNumberHeaderCellClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    Wk
  {/if}
</WeekCalendarPrimitive.WeekNumberHeaderCell>
