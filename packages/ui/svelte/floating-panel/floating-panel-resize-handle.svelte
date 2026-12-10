<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelResizeHandleProps,
  } from '@hamur/ui-svelte/floating-panel'
  import {
    floatingPanelResizeHandleClassName,
    floatingPanelResizeHandleGripClassName,
  } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: FloatingPanelResizeHandleProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<FloatingPanelPrimitive.ResizeHandle
  bind:ref
  data-slot="floating-panel-resize-handle"
  class={cn(floatingPanelResizeHandleClassName, className)}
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
      class={floatingPanelResizeHandleGripClassName}
    >
      <path d="M21 13 13 21" />
      <path d="M21 19 19 21" />
    </svg>
  {/if}
</FloatingPanelPrimitive.ResizeHandle>
