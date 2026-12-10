<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearRangePickerCalendarProps } from '@hamur/ui-svelte/year-range-picker'
  import { yearCalendarClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { YearCalendarContent } from '../year-calendar'

  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    ...restProps
  }: YearRangePickerCalendarProps &
    ComponentProps<typeof YearCalendarContent> & {
      class?: ClassValue
    } = $props()
</script>

<YearRangePickerPrimitive.Calendar
  bind:ref
  data-slot="year-range-picker-calendar"
  class={cn(yearCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <YearCalendarContent {buttonVariant} />
  {/if}
</YearRangePickerPrimitive.Calendar>
