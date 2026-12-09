<script lang="ts">
  import { Dialog as DialogPrimitive, type DialogPortalProps } from '@hamur/ui-svelte/dialog'

  let { ref = $bindable(null), ...restProps }: DialogPortalProps = $props()
</script>

<DialogPrimitive.Portal bind:ref data-slot="dialog-portal" {...restProps} />
