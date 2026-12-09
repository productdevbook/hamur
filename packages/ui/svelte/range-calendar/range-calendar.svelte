<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { RangeCalendar as RangeCalendarPrimitive, type RangeCalendarRootProps } from '@hamur/ui-svelte/range-calendar'
  import { calendarClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { CalendarContent } from '../calendar'

  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    showOutsideDays,
    ...restProps
  }: RangeCalendarRootProps & {
    class?: ClassValue
    buttonVariant?: ComponentProps<typeof CalendarContent>['buttonVariant']
    showOutsideDays?: boolean
  } = $props()
</script>

<RangeCalendarPrimitive.Root
  bind:ref
  data-slot="range-calendar"
  class={cn(calendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <CalendarContent
      months={restProps.visibleMonths}
      {buttonVariant}
      {showOutsideDays}
      views={restProps.views !== undefined}
    />
  {/if}
</RangeCalendarPrimitive.Root>
