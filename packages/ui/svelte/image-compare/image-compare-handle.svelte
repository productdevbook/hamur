<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCompare as ImageComparePrimitive,
    type ImageCompareHandleProps,
  } from '@hamur/ui-svelte/image-compare'
  import { imageCompareHandleClassName } from '../../styles/image-compare.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCompareHandleProps & { class?: ClassValue } = $props()
</script>

<ImageComparePrimitive.Handle
  bind:ref
  data-slot="image-compare-handle"
  class={cn(imageCompareHandleClassName, className)}
  {...restProps}
/>
