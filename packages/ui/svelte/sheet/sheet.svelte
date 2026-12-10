<script lang="ts">
  import { Dialog as SheetPrimitive, type DialogRootProps } from '@hamur/ui-svelte/dialog'

  let restProps: DialogRootProps = $props()
</script>

<SheetPrimitive.Root {...restProps} />
