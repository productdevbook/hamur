<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    Stories as StoriesPrimitive,
    type StoriesAutoplayControlProps,
  } from '@hamur/ui-svelte/stories'
  import { storiesAutoplayControlClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    children,
    ...restProps
  }: StoriesAutoplayControlProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.AutoplayControl
  bind:ref
  data-slot="stories-autoplay-control"
  class={cn(buttonVariants({ variant, size }), storiesAutoplayControlClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="play">
      <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
    </svg>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="pause">
      <rect x="14" y="3" width="5" height="18" rx="1" />
      <rect x="5" y="3" width="5" height="18" rx="1" />
    </svg>
  {/if}
</StoriesPrimitive.AutoplayControl>
