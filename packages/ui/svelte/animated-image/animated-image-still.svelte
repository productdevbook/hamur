<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnimatedImage as AnimatedImagePrimitive,
    type AnimatedImageStillProps,
  } from '@hamur/ui-svelte/animated-image'
  import { animatedImageStillClassName } from '../../styles/animated-image.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AnimatedImageStillProps & {
    ref?: HTMLElementTagNameMap['canvas'] | null
    class?: ClassValue
  } = $props()
</script>

<AnimatedImagePrimitive.Still
  bind:ref
  data-slot="animated-image-still"
  class={cn(animatedImageStillClassName, className)}
  {...restProps}
/>
