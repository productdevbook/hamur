<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarViewTriggerProps } from '@hamur/ui-svelte/calendar'
  import { calendarViewTriggerClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: CalendarViewTriggerProps & {
    class?: ClassValue
  } = $props()
</script>

<CalendarPrimitive.ViewTrigger
  bind:ref
  data-slot="calendar-view-trigger"
  class={cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), calendarViewTriggerClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- lucide's ChevronDown, turned over while a month or year grid shows. -->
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
</CalendarPrimitive.ViewTrigger>
