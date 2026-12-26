<script lang="ts">
  import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-svelte/search-highlight'
  import type { SearchHighlightPreviousProps } from '@hamur/ui-svelte/search-highlight'
  import { searchHighlightPreviousClassName } from '../../styles/search-highlight.ts'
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
  }: SearchHighlightPreviousProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SearchHighlightPrimitive.Previous
  bind:ref
  data-slot="search-highlight-previous"
  class={cn(buttonVariants({ variant, size }), searchHighlightPreviousClassName, className)}
  {...restProps}
/>
