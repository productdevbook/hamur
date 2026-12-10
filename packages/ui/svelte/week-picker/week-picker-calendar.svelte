<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekPicker as WeekPickerPrimitive,
    type WeekPickerCalendarProps,
  } from '@hamur/ui-svelte/week-picker'
  import { weekCalendarClassName } from '../../styles/week-calendar.ts'
  import { WeekCalendarContent } from '../week-calendar'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WeekPickerCalendarProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekPickerPrimitive.Calendar
  bind:ref
  data-slot="week-picker-calendar"
  class={cn(weekCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <WeekCalendarContent />
  {/if}
</WeekPickerPrimitive.Calendar>
