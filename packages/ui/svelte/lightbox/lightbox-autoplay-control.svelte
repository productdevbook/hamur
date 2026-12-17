<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxControlProps,
  } from '@hamur/ui-svelte/lightbox'
  import {
    lightboxAutoplayPauseIconClassName,
    lightboxAutoplayPlayIconClassName,
    lightboxControlClassName,
  } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: LightboxControlProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.AutoplayControl
  bind:ref
  data-slot="lightbox-autoplay-control"
  class={cn(lightboxControlClassName, className)}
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
      class={lightboxAutoplayPlayIconClassName}
    >
      <polygon points="6 3 20 12 6 21 6 3" />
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
      class={lightboxAutoplayPauseIconClassName}
    >
      <rect x="14" y="4" width="4" height="16" rx="1" />
      <rect x="6" y="4" width="4" height="16" rx="1" />
    </svg>
  {/if}
</LightboxPrimitive.AutoplayControl>
