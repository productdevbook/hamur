<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { YearRangeCalendar as YearRangeCalendarPrimitive, type YearRangeCalendarRootProps } from '@hamur/ui-svelte/year-range-calendar'
  import { yearCalendarClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { YearCalendarContent } from '../year-calendar'

  // No shadcn item: the Year Calendar's markup on the range Root, Base UI's ID as slug.
  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    ...restProps
  }: YearRangeCalendarRootProps & {
    class?: ClassValue
    buttonVariant?: ComponentProps<typeof YearCalendarContent>['buttonVariant']
  } = $props()
</script>

<YearRangeCalendarPrimitive.Root
  bind:ref
  data-slot="year-range-calendar"
  class={cn(yearCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <YearCalendarContent {buttonVariant} />
  {/if}
</YearRangeCalendarPrimitive.Root>
