<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
  import type { MonthPickerCalendarProps } from '@hamur/ui-svelte/month-picker'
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
  }: MonthPickerCalendarProps &
    ComponentProps<typeof MonthCalendarContent> & {
      class?: ClassValue
    } = $props()
</script>

<MonthPickerPrimitive.Calendar
  bind:ref
  data-slot="month-picker-calendar"
  class={cn(monthCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <MonthCalendarContent {years} {buttonVariant} />
  {/if}
</MonthPickerPrimitive.Calendar>
