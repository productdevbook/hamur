<script lang="ts">
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelTriggerProps,
  } from '@hamur/ui-svelte/floating-panel'

  let { ref = $bindable(null), ...restProps }: FloatingPanelTriggerProps = $props()
</script>

<FloatingPanelPrimitive.Trigger bind:ref data-slot="floating-panel-trigger" {...restProps} />
