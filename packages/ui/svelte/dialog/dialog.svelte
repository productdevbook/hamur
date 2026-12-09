<script lang="ts">
  import { Dialog as DialogPrimitive, type DialogRootProps } from '@hamur/ui-svelte/dialog'

  let restProps: DialogRootProps = $props()
</script>

<DialogPrimitive.Root {...restProps} />
