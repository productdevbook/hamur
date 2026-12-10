<script lang="ts">
  import {
    Popover as PopoverPrimitive,
    type PopoverTriggerProps,
  } from '@hamur/ui-svelte/popover'

  let { ref = $bindable(null), ...restProps }: PopoverTriggerProps = $props()
</script>

<PopoverPrimitive.Trigger bind:ref data-slot="popover-trigger" {...restProps} />
