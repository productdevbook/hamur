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
    ...restProps,
  }: StoriesAutoplayControlProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.AutoplayControl
  bind:ref
  data-slot="stories-autoplay-control"
  class={cn(buttonVariants({ variant, size }), storiesAutoplayControlClassName, className)}
  {...restProps}
/>
