<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    AnimatedImage as AnimatedImagePrimitive,
    type AnimatedImagePlayControlProps,
  } from '@hamur/ui-svelte/animated-image'
  import { animatedImagePlayControlClassName } from '../../styles/animated-image.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    ...restProps,
  }: AnimatedImagePlayControlProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<AnimatedImagePrimitive.PlayControl
  bind:ref
  data-slot="animated-image-play-control"
  class={cn(buttonVariants({ variant, size }), animatedImagePlayControlClassName, className)}
  {...restProps}
/>
