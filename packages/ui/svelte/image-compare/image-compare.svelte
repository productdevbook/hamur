<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCompare as ImageComparePrimitive,
    type ImageCompareRootProps,
  } from '@hamur/ui-svelte/image-compare'
  import { imageCompareClassName } from '../../styles/image-compare.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCompareRootProps & { class?: ClassValue } = $props()
</script>

<ImageComparePrimitive.Root
  bind:ref
  data-slot="image-compare"
  class={cn(imageCompareClassName, className)}
  {...restProps}
/>
