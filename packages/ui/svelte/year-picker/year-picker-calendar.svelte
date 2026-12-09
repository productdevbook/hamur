<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { YearPicker as YearPickerPrimitive } from '@hamur/ui-svelte/year-picker'
  import type { YearPickerCalendarProps } from '@hamur/ui-svelte/year-picker'
  import { yearCalendarClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { YearCalendarContent } from '../year-calendar'

  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    ...restProps
  }: YearPickerCalendarProps &
    ComponentProps<typeof YearCalendarContent> & {
      class?: ClassValue
    } = $props()
</script>

<YearPickerPrimitive.Calendar
  bind:ref
  data-slot="year-picker-calendar"
  class={cn(yearCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <YearCalendarContent {buttonVariant} />
  {/if}
</YearPickerPrimitive.Calendar>
