<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DatePickerCalendarProps } from '@hamur/ui-svelte/date-picker'
  import { calendarClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { CalendarContent } from '../calendar'

  let {
    ref = $bindable(null),
    class: className,
    children,
    months,
    buttonVariant,
    views,
    showOutsideDays,
    ...restProps
  }: DatePickerCalendarProps &
    ComponentProps<typeof CalendarContent> & {
      class?: ClassValue
    } = $props()
</script>

<DateRangePickerPrimitive.Calendar
  bind:ref
  data-slot="date-range-picker-calendar"
  class={cn(calendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <CalendarContent {views} {months} {buttonVariant} {showOutsideDays} />
  {/if}
</DateRangePickerPrimitive.Calendar>
