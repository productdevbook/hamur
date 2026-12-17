<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerClearProps } from '@hamur/ui-svelte/time-picker'
  import { datePickerClearClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: TimePickerClearProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<TimePickerPrimitive.Clear
  bind:ref
  data-slot="time-picker-clear"
  class={cn(buttonVariants({ variant, size }), datePickerClearClassName, className)}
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
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  {/if}
</TimePickerPrimitive.Clear>
