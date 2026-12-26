<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stories as StoriesPrimitive, type StoriesViewportProps } from '@hamur/ui-svelte/stories'
  import { storiesViewportClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: StoriesViewportProps & {
    class?: ClassValue
  } = $props()
</script>

<StoriesPrimitive.Viewport
  bind:ref
  data-slot="stories-viewport"
  class={cn(storiesViewportClassName, className)}
  {...restProps}
/>
