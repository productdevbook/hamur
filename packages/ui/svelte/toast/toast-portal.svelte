<script lang="ts">
  import { Toast as ToastPrimitive, type ToastPortalProps } from '@hamur/ui-svelte/toast'

  let { ref = $bindable(null), ...restProps }: ToastPortalProps & { ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ToastPrimitive.Portal bind:ref data-slot="toast-portal" {...restProps} />
