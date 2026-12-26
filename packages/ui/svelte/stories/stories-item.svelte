<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stories as StoriesPrimitive, type StoriesItemProps } from '@hamur/ui-svelte/stories'
  import { storiesItemClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: StoriesItemProps & {
    class?: ClassValue
  } = $props()
</script>

<StoriesPrimitive.Item
  bind:ref
  data-slot="stories-item"
  class={cn(storiesItemClassName, className)}
  {...restProps}
/>
