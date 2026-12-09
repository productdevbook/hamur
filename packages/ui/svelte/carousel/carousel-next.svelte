<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import type { CarouselNextProps } from '@hamur/ui-svelte/carousel'
  import {
    carouselButtonClassName,
    carouselButtonIconClassName,
    carouselButtonLabelClassName,
    carouselNextHorizontalClassName,
    carouselNextVerticalClassName,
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
  }: CarouselNextProps & {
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
        ? carouselNextHorizontalClassName
        : carouselNextVerticalClassName,
      props.class,
    )}
  />
{/snippet}

<CarouselPrimitive.Next
  bind:ref
  render={button}
  data-slot="carousel-next"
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
    <path d="m9 18 6-6-6-6" />
  </svg>
  <span class={carouselButtonLabelClassName}>Next slide</span>
</CarouselPrimitive.Next>
