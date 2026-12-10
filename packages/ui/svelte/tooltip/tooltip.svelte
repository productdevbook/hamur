<script lang="ts">
  import { Tooltip as TooltipPrimitive, type TooltipRootProps } from '@hamur/ui-svelte/tooltip'

  let restProps: TooltipRootProps = $props()
</script>

<TooltipPrimitive.Root {...restProps} />
