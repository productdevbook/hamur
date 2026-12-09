<script lang="ts">
  import {
    Collapsible as CollapsiblePrimitive,
    type CollapsiblePanelProps,
  } from '@hamur/ui-svelte/collapsible'

  let { ref = $bindable(null), ...restProps }: CollapsiblePanelProps = $props()
</script>

<CollapsiblePrimitive.Panel bind:ref data-slot="collapsible-content" {...restProps} />
