<script lang="ts">
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightCollectionProps,
  } from '@hamur/ui-svelte/spotlight'

  // `Spotlight.Collection` renders no element, so it has no `data-slot`.
  let restProps: SpotlightCollectionProps = $props()
</script>

<SpotlightPrimitive.Collection {...restProps} />
