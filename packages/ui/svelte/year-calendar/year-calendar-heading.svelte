<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarHeadingProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarHeadingClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearCalendarHeadingProps & {
    class?: ClassValue
  } = $props()
</script>

<YearCalendarPrimitive.Heading bind:ref data-slot="year-calendar-heading" class={cn(yearCalendarHeadingClassName, className)} {...restProps} />
