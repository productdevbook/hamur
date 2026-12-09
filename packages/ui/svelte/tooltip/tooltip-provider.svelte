<script lang="ts">
  import {
    Tooltip as TooltipPrimitive,
    type TooltipProviderProps,
  } from '@hamur/ui-svelte/tooltip'

  let { delay = 0, ...restProps }: TooltipProviderProps = $props()
</script>

<TooltipPrimitive.Provider {delay} {...restProps} />
