<script lang="ts">
  import { Dialog as DialogPrimitive, type DialogCloseProps } from '@hamur/ui-svelte/dialog'

  let { ref = $bindable(null), ...restProps }: DialogCloseProps = $props()
</script>

<DialogPrimitive.Close bind:ref data-slot="dialog-close" {...restProps} />
