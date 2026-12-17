<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCompare as ImageComparePrimitive,
    type ImageCompareAfterProps,
  } from '@hamur/ui-svelte/image-compare'
  import { imageCompareLayerClassName } from '../../styles/image-compare.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCompareAfterProps & { class?: ClassValue } = $props()
</script>

<ImageComparePrimitive.After
  bind:ref
  data-slot="image-compare-after"
  class={cn(imageCompareLayerClassName, className)}
  {...restProps}
/>
