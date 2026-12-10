<script lang="ts">
  import {
    PreviewCard as PreviewCardPrimitive,
    type PreviewCardRootProps,
  } from '@hamur/ui-svelte/preview-card'

  let restProps: PreviewCardRootProps = $props()
</script>

<PreviewCardPrimitive.Root {...restProps} />
