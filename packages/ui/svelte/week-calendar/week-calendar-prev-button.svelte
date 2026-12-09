<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarPrevButtonProps,
  } from '@hamur/ui-svelte/week-calendar'
  import {
    weekCalendarNavButtonClassName,
    weekCalendarNavIconClassName,
  } from '../../styles/week-calendar.ts'
  import { buttonVariants } from '../button'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WeekCalendarPrevButtonProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.PrevButton
  bind:ref
  data-slot="week-calendar-prev-button"
  class={cn(buttonVariants({ variant: 'ghost' }), weekCalendarNavButtonClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={weekCalendarNavIconClassName}
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  {/if}
</WeekCalendarPrimitive.PrevButton>
