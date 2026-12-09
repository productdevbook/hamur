<script lang="ts">
  import {
    Collapsible as CollapsiblePrimitive,
    type CollapsibleTriggerProps,
  } from '@hamur/ui-svelte/collapsible'

  let { ref = $bindable(null), ...restProps }: CollapsibleTriggerProps = $props()
</script>

<CollapsiblePrimitive.Trigger bind:ref data-slot="collapsible-trigger" {...restProps} />
