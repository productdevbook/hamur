<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarPrevButtonProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarNavButtonClassName, yearCalendarNavIconClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    children,
    ...restProps
  }: YearCalendarPrevButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
  } = $props()
</script>

<YearCalendarPrimitive.PrevButton
  bind:ref
  data-slot="year-calendar-prev-button"
  class={cn(buttonVariants({ variant }), yearCalendarNavButtonClassName, className)}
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
      class={yearCalendarNavIconClassName}
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  {/if}
</YearCalendarPrimitive.PrevButton>
