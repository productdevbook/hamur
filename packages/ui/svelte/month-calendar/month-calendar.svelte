<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarRootProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import MonthCalendarContent from './month-calendar-content.svelte'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    ...restProps
  }: MonthCalendarRootProps & {
    class?: ClassValue
    buttonVariant?: ComponentProps<typeof MonthCalendarContent>['buttonVariant']
  } = $props()
</script>

<MonthCalendarPrimitive.Root
  bind:ref
  data-slot="month-calendar"
  class={cn(monthCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <MonthCalendarContent years={restProps.visibleYears} {buttonVariant} />
  {/if}
</MonthCalendarPrimitive.Root>
