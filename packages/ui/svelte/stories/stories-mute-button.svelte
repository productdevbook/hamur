<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Stories as StoriesPrimitive, type StoriesMuteButtonProps } from '@hamur/ui-svelte/stories'
  import { storiesMuteButtonClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    ...restProps,
  }: StoriesMuteButtonProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.MuteButton
  bind:ref
  data-slot="stories-mute-button"
  class={cn(buttonVariants({ variant, size }), storiesMuteButtonClassName, className)}
  {...restProps}
/>
