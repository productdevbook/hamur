<script lang="ts">
  import { Popconfirm as PopconfirmPrimitive, type PopconfirmRootProps } from '@hamur/ui-svelte/popconfirm'

  let restProps: PopconfirmRootProps = $props()
</script>

<PopconfirmPrimitive.Root {...restProps} />
