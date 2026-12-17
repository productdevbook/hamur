<script lang="ts">
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightPortalProps,
  } from '@hamur/ui-svelte/spotlight'

  let { ref = $bindable(null), ...restProps }: SpotlightPortalProps = $props()
</script>

<SpotlightPrimitive.Portal bind:ref data-slot="spotlight-portal" {...restProps} />
