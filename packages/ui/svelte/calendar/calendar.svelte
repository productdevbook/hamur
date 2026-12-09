<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarRootProps } from '@hamur/ui-svelte/calendar'
  import { calendarClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import CalendarContent from './calendar-content.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    showOutsideDays,
    ...restProps
  }: CalendarRootProps & {
    class?: ClassValue
    buttonVariant?: ComponentProps<typeof CalendarContent>['buttonVariant']
    showOutsideDays?: boolean
  } = $props()
</script>

<CalendarPrimitive.Root
  bind:ref
  data-slot="calendar"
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
</CalendarPrimitive.Root>
