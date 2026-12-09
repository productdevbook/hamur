<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarDayProps } from '@hamur/ui-svelte/calendar'
  import { calendarDayClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarDayProps & {
    class?: ClassValue
  } = $props()
</script>

<CalendarPrimitive.Day
  bind:ref
  data-slot="calendar-day"
  class={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), calendarDayClassName, className)}
  {...restProps}
/>
