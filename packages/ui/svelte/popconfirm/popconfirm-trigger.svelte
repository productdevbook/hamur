<script lang="ts">
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmTriggerProps,
  } from '@hamur/ui-svelte/popconfirm'

  let { ref = $bindable(null), ...restProps }: PopconfirmTriggerProps = $props()
</script>

<PopconfirmPrimitive.Trigger bind:ref data-slot="popconfirm-trigger" {...restProps} />
