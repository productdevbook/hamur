<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Clipboard as ClipboardPrimitive,
    type ClipboardIndicatorProps,
  } from '@hamur/ui-svelte/clipboard'
  import {
    clipboardIndicatorClassName,
    clipboardIndicatorCopiedClassName,
    clipboardIndicatorCopyClassName,
    clipboardIndicatorFailedClassName,
  } from '../../styles/clipboard.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: ClipboardIndicatorProps & { class?: ClassValue } = $props()
</script>

<ClipboardPrimitive.Indicator
  bind:ref
  data-slot="clipboard-indicator"
  class={cn(clipboardIndicatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={clipboardIndicatorCopyClassName}
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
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
      class={clipboardIndicatorCopiedClassName}
    >
      <path d="M20 6 9 17l-5-5" />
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
      class={clipboardIndicatorFailedClassName}
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  {/if}
</ClipboardPrimitive.Indicator>
