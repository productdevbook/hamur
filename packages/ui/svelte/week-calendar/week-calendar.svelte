<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarRootProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import WeekCalendarContent from './week-calendar-content.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WeekCalendarRootProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.Root
  bind:ref
  data-slot="week-calendar"
  class={cn(weekCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <WeekCalendarContent />
  {/if}
</WeekCalendarPrimitive.Root>
