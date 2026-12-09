<script lang="ts">
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelPortalProps,
  } from '@hamur/ui-svelte/floating-panel'

  let { ref = $bindable(null), ...restProps }: FloatingPanelPortalProps = $props()
</script>

<FloatingPanelPrimitive.Portal bind:ref data-slot="floating-panel-portal" {...restProps} />
