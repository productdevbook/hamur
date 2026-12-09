<script lang="ts">
  import {
    Collapsible as CollapsiblePrimitive,
    type CollapsibleRootProps,
  } from '@hamur/ui-svelte/collapsible'

  // No classes, as in base-vega: the app styles the trigger and panel.
  let { ref = $bindable(null), ...restProps }: CollapsibleRootProps = $props()
</script>

<CollapsiblePrimitive.Root bind:ref data-slot="collapsible" {...restProps} />
