<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelMinimizeProps,
  } from '@hamur/ui-svelte/floating-panel'
  import { floatingPanelButtonClassName } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: FloatingPanelMinimizeProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<FloatingPanelPrimitive.Minimize
  bind:ref
  data-slot="floating-panel-minimize"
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
      <path d="M5 12h14" />
    </svg>
  {/if}
</FloatingPanelPrimitive.Minimize>
