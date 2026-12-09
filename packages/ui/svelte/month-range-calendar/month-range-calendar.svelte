<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangeCalendar as MonthRangeCalendarPrimitive, type MonthRangeCalendarRootProps } from '@hamur/ui-svelte/month-range-calendar'
  import { monthCalendarClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { MonthCalendarContent } from '../month-calendar'

  // No shadcn item: the Month Calendar's markup on the range Root, Base UI's ID as slug.
  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    ...restProps
  }: MonthRangeCalendarRootProps & {
    class?: ClassValue
    buttonVariant?: ComponentProps<typeof MonthCalendarContent>['buttonVariant']
  } = $props()
</script>

<MonthRangeCalendarPrimitive.Root
  bind:ref
  data-slot="month-range-calendar"
  class={cn(monthCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <MonthCalendarContent years={restProps.visibleYears} {buttonVariant} />
  {/if}
</MonthRangeCalendarPrimitive.Root>
