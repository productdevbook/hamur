<script lang="ts">
  import { Select as SelectPrimitive, type SelectRootProps } from '@hamur/ui-svelte/select'

  let restProps: SelectRootProps = $props()
</script>

<SelectPrimitive.Root {...restProps} />
