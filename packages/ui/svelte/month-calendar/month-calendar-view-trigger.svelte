<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarViewTriggerProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarViewTriggerClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: MonthCalendarViewTriggerProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.ViewTrigger
  bind:ref
  data-slot="month-calendar-view-trigger"
  class={cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), monthCalendarViewTriggerClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- lucide's ChevronDown, turned over while the year grid shows. -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  {/if}
</MonthCalendarPrimitive.ViewTrigger>
