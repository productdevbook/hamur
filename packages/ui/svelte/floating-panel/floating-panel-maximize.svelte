<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelMaximizeProps,
  } from '@hamur/ui-svelte/floating-panel'
  import {
    floatingPanelButtonClassName,
    floatingPanelMaximizeClassName,
    floatingPanelMaximizeIconClassName,
    floatingPanelRestoreIconClassName,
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
  }: FloatingPanelMaximizeProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<FloatingPanelPrimitive.Maximize
  bind:ref
  data-slot="floating-panel-maximize"
  class={cn(
    buttonVariants({ variant, size }),
    floatingPanelButtonClassName,
    floatingPanelMaximizeClassName,
    className,
  )}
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
      class={floatingPanelMaximizeIconClassName}
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={floatingPanelRestoreIconClassName}
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  {/if}
</FloatingPanelPrimitive.Maximize>
