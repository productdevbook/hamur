<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Stories as StoriesPrimitive, type StoriesNextProps } from '@hamur/ui-svelte/stories'
  import { storiesNextClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    ...restProps,
  }: StoriesNextProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.Next
  bind:ref
  data-slot="stories-next"
  class={cn(buttonVariants({ variant, size }), storiesNextClassName, className)}
  {...restProps}
/>
