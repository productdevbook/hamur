<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import type { CarouselPreviousProps } from '@hamur/ui-svelte/carousel'
  import {
    carouselButtonClassName,
    carouselButtonIconClassName,
    carouselButtonLabelClassName,
    carouselPreviousHorizontalClassName,
    carouselPreviousVerticalClassName,
  } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'
  import { useCarousel } from './carousel.svelte'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    ...restProps
  }: CarouselPreviousProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: ComponentProps<typeof Button>['variant']
    size?: ComponentProps<typeof Button>['size']
  } = $props()

  const carousel = useCarousel()
</script>

{#snippet button(props: Record<string, any>)}
  <Button
    {...props}
    {variant}
    {size}
    class={cn(
      carouselButtonClassName,
      carousel.orientation === 'horizontal'
        ? carouselPreviousHorizontalClassName
        : carouselPreviousVerticalClassName,
      props.class,
    )}
  />
{/snippet}

<CarouselPrimitive.Previous
  bind:ref
  render={button}
  data-slot="carousel-previous"
  class={cn(className)}
  {...restProps}
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={carouselButtonIconClassName}
  >
    <path d="m15 18-6-6 6-6" />
  </svg>
  <span class={carouselButtonLabelClassName}>Previous slide</span>
</CarouselPrimitive.Previous>
