<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelCloseProps,
  } from '@hamur/ui-svelte/floating-panel'
  import {
    floatingPanelButtonClassName,
    floatingPanelCloseLabelClassName,
  } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: FloatingPanelCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<FloatingPanelPrimitive.Close
  bind:ref
  data-slot="floating-panel-close"
  class={cn(buttonVariants({ variant, size }), floatingPanelButtonClassName, className)}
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
    <span class={floatingPanelCloseLabelClassName}>Close</span>
  {/if}
</FloatingPanelPrimitive.Close>
