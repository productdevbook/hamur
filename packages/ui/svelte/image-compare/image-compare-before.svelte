<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCompare as ImageComparePrimitive,
    type ImageCompareBeforeProps,
  } from '@hamur/ui-svelte/image-compare'
  import { imageCompareLayerClassName } from '../../styles/image-compare.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCompareBeforeProps & { class?: ClassValue } = $props()
</script>

<ImageComparePrimitive.Before
  bind:ref
  data-slot="image-compare-before"
  class={cn(imageCompareLayerClassName, className)}
  {...restProps}
/>
