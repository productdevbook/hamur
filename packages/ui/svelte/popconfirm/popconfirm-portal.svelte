<script lang="ts">
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmPortalProps,
  } from '@hamur/ui-svelte/popconfirm'

  let { ref = $bindable(null), ...restProps }: PopconfirmPortalProps = $props()
</script>

<PopconfirmPrimitive.Portal bind:ref {...restProps} />
