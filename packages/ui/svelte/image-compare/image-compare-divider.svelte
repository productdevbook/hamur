<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCompare as ImageComparePrimitive,
    type ImageCompareDividerProps,
  } from '@hamur/ui-svelte/image-compare'
  import { imageCompareDividerClassName } from '../../styles/image-compare.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCompareDividerProps & { class?: ClassValue } = $props()
</script>

<ImageComparePrimitive.Divider
  bind:ref
  data-slot="image-compare-divider"
  class={cn(imageCompareDividerClassName, className)}
  {...restProps}
/>
