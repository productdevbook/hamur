<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Rating as RatingPrimitive, type RatingClearProps } from '@hamur/ui-svelte/rating'
  import { ratingClearClassName } from '../../styles/rating.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: RatingClearProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['button'] | null } = $props()
</script>

<RatingPrimitive.Clear
  bind:ref
  data-slot="rating-clear"
  class={cn(ratingClearClassName, className)}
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
</RatingPrimitive.Clear>
