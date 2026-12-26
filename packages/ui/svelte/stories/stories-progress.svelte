<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stories as StoriesPrimitive, type StoriesProgressProps } from '@hamur/ui-svelte/stories'
  import { storiesProgressClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: StoriesProgressProps & {
    class?: ClassValue
  } = $props()
</script>

<StoriesPrimitive.Progress
  bind:ref
  data-slot="stories-progress"
  class={cn(storiesProgressClassName, className)}
  {...restProps}
/>
