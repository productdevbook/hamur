<script lang="ts">
  import { Toast as ToastPrimitive, type ToastProviderProps } from '@hamur/ui-svelte/toast'

  // Base UI's provider renders no element, so it takes no data-slot.
  let restProps: ToastProviderProps = $props()
</script>

<ToastPrimitive.Provider {...restProps} />
