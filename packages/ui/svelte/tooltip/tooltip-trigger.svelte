<script lang="ts">
  import {
    Tooltip as TooltipPrimitive,
    type TooltipTriggerProps,
  } from '@hamur/ui-svelte/tooltip'

  let { ref = $bindable(null), ...restProps }: TooltipTriggerProps = $props()
</script>

<TooltipPrimitive.Trigger bind:ref data-slot="tooltip-trigger" {...restProps} />
