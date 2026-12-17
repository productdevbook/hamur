<script lang="ts">
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightRootProps,
  } from '@hamur/ui-svelte/spotlight'

  // No shadcn item: one name per Base UI part.
  let restProps: SpotlightRootProps = $props()
</script>

<SpotlightPrimitive.Root {...restProps} />
