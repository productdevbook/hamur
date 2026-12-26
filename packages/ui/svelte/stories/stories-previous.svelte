<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Stories as StoriesPrimitive, type StoriesPreviousProps } from '@hamur/ui-svelte/stories'
  import { storiesPreviousClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    ...restProps,
  }: StoriesPreviousProps & {
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<StoriesPrimitive.Previous
  bind:ref
  data-slot="stories-previous"
  class={cn(buttonVariants({ variant, size }), storiesPreviousClassName, className)}
  {...restProps}
/>
