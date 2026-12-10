<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarPrevButtonProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarNavButtonClassName, monthCalendarNavIconClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    children,
    ...restProps
  }: MonthCalendarPrevButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
  } = $props()
</script>

<MonthCalendarPrimitive.PrevButton
  bind:ref
  data-slot="month-calendar-prev-button"
  class={cn(buttonVariants({ variant }), monthCalendarNavButtonClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- lucide's icon, inline and hidden from assistive technology (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={monthCalendarNavIconClassName}
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  {/if}
</MonthCalendarPrimitive.PrevButton>
