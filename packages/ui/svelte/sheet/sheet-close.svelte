<script lang="ts">
  import { Dialog as SheetPrimitive, type DialogCloseProps } from '@hamur/ui-svelte/dialog'

  let { ref = $bindable(null), ...restProps }: DialogCloseProps = $props()
</script>

<SheetPrimitive.Close bind:ref data-slot="sheet-close" {...restProps} />
