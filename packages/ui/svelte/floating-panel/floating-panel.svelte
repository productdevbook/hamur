<script lang="ts">
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelRootProps,
  } from '@hamur/ui-svelte/floating-panel'

  let restProps: FloatingPanelRootProps = $props()
</script>

<FloatingPanelPrimitive.Root {...restProps} />
