<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarRootProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import YearCalendarContent from './year-calendar-content.svelte'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let {
    ref = $bindable(null),
    class: className,
    children,
    buttonVariant,
    ...restProps
  }: YearCalendarRootProps & {
    class?: ClassValue
    buttonVariant?: ComponentProps<typeof YearCalendarContent>['buttonVariant']
  } = $props()
</script>

<YearCalendarPrimitive.Root
  bind:ref
  data-slot="year-calendar"
  class={cn(yearCalendarClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <YearCalendarContent {buttonVariant} />
  {/if}
</YearCalendarPrimitive.Root>
