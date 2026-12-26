<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Stories as StoriesPrimitive,
    type StoriesProgressSegmentProps,
  } from '@hamur/ui-svelte/stories'
  import { storiesProgressSegmentClassName } from '../../styles/stories.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: StoriesProgressSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<StoriesPrimitive.ProgressSegment
  bind:ref
  data-slot="stories-progress-segment"
  class={cn(storiesProgressSegmentClassName, className)}
  {...restProps}
/>
