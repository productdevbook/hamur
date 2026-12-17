<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxControlProps,
  } from '@hamur/ui-svelte/lightbox'
  import {
    lightboxControlClassName,
    lightboxControlIconClassName,
    lightboxNextClassName,
  } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: LightboxControlProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Next
  bind:ref
  data-slot="lightbox-next"
  class={cn(lightboxControlClassName, lightboxNextClassName, className)}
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
      class={lightboxControlIconClassName}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  {/if}
</LightboxPrimitive.Next>
