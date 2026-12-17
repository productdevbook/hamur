<script lang="ts">
  import {
    ImageCompare,
    ImageCompareAfter,
    ImageCompareBefore,
    ImageCompareDivider,
    ImageCompareHandle,
  } from '../../../svelte/image-compare'

  let { label, rootClass }: { label: string; rootClass: string } = $props()
</script>

<ImageCompare class={rootClass}>
  <ImageCompareBefore>
    <img src="before.jpg" alt="Before" />
  </ImageCompareBefore>
  <ImageCompareAfter>
    <img src="after.jpg" alt="After" />
  </ImageCompareAfter>
  <ImageCompareDivider />
  <ImageCompareHandle aria-label={label} />
</ImageCompare>
