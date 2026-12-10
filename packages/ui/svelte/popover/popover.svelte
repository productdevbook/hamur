<script lang="ts">
  import { Popover as PopoverPrimitive, type PopoverRootProps } from '@hamur/ui-svelte/popover'

  let restProps: PopoverRootProps = $props()
</script>

<PopoverPrimitive.Root {...restProps} />
