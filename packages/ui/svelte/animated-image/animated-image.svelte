<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnimatedImage as AnimatedImagePrimitive,
    type AnimatedImageRootProps,
  } from '@hamur/ui-svelte/animated-image'
  import { animatedImageClassName } from '../../styles/animated-image.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AnimatedImageRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<AnimatedImagePrimitive.Root
  bind:ref
  data-slot="animated-image"
  class={cn(animatedImageClassName, className)}
  {...restProps}
/>
