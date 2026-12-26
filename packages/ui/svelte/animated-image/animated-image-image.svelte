<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnimatedImage as AnimatedImagePrimitive,
    type AnimatedImageImageProps,
  } from '@hamur/ui-svelte/animated-image'
  import { animatedImageImageClassName } from '../../styles/animated-image.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AnimatedImageImageProps & {
    ref?: HTMLElementTagNameMap['img'] | null
    class?: ClassValue
  } = $props()
</script>

<AnimatedImagePrimitive.Image
  bind:ref
  data-slot="animated-image-image"
  class={cn(animatedImageImageClassName, className)}
  {...restProps}
/>
