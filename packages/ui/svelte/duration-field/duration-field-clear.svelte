<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { DurationField as DurationFieldPrimitive } from '@hamur/ui-svelte/duration-field'
  import type { DateFieldClearProps } from '@hamur/ui-svelte/date-field'
  import { durationFieldClearClassName } from '../../styles/duration-field.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: DateFieldClearProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<DurationFieldPrimitive.Clear
  bind:ref
  data-slot="duration-field-clear"
  class={cn(buttonVariants({ variant, size }), durationFieldClearClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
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
</DurationFieldPrimitive.Clear>
