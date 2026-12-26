<script lang="ts">
  import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-svelte/search-highlight'
  import type { SearchHighlightNextProps } from '@hamur/ui-svelte/search-highlight'
  import { searchHighlightNextClassName } from '../../styles/search-highlight.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    ...restProps,
  }: SearchHighlightNextProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SearchHighlightPrimitive.Next
  bind:ref
  data-slot="search-highlight-next"
  class={cn(buttonVariants({ variant, size }), searchHighlightNextClassName, className)}
  {...restProps}
/>
