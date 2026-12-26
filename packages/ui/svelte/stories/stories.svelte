<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stories as StoriesPrimitive, type StoriesRootProps } from '@hamur/ui-svelte/stories'
  import { storiesClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: StoriesRootProps & {
    class?: ClassValue
  } = $props()
</script>

<StoriesPrimitive.Root
  bind:ref
  data-slot="stories"
  class={cn(storiesClassName, className)}
  {...restProps}
/>
