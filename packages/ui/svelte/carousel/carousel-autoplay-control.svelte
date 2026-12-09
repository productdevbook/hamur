<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import type {
    CarouselAutoplayControlProps,
    CarouselAutoplayControlState,
  } from '@hamur/ui-svelte/carousel'
  import { carouselAutoplayControlClassName } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // Starts and stops the rotation of a Carousel with `autoplay`; shadcn has no counterpart.
  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    children,
    ...restProps
  }: CarouselAutoplayControlProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: ComponentProps<typeof Button>['variant']
    size?: ComponentProps<typeof Button>['size']
  } = $props()
</script>

{#snippet button(props: Record<string, any>, state: CarouselAutoplayControlState)}
  <Button
    {...props}
    {variant}
    {size}
    class={cn(carouselAutoplayControlClassName, props.class)}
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
        {#if state.playing}
          <rect x="14" y="3" width="5" height="18" rx="1" />
          <rect x="5" y="3" width="5" height="18" rx="1" />
        {:else}
          <path
            d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
          />
        {/if}
      </svg>
    {/if}
  </Button>
{/snippet}

<CarouselPrimitive.AutoplayControl
  bind:ref
  render={button}
  data-slot="carousel-autoplay-control"
  class={cn(className)}
  {children}
  {...restProps}
/>
