<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthRangePickerCalendarProps } from '@hamur/ui-svelte/month-range-picker'
  import { monthCalendarClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { MonthCalendarContent } from '../month-calendar'

  let {
    ref = $bindable(null),
    class: className,
    children,
    years,
    buttonVariant,
    ...restProps
  }: MonthRangePickerCalendarProps &
    ComponentProps<typeof MonthCalendarContent> & {
      class?: ClassValue
    } = $props()
</script>

<MonthRangePickerPrimitive.Calendar
  bind:ref
  data-slot="month-range-picker-calendar"
  class={cn(monthCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <MonthCalendarContent {years} {buttonVariant} />
  {/if}
</MonthRangePickerPrimitive.Calendar>
