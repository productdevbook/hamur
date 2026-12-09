<script lang="ts">
  import {
    Cascader as CascaderPrimitive,
    type CascaderRootProps,
  } from '@hamur/ui-svelte/cascader'

  // No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
  // `CascaderPortal` > `CascaderPositioner` > `CascaderPopup`, as the headless anatomy has it, or
  // the Columns alone inline.
  let restProps: CascaderRootProps = $props()
</script>

<CascaderPrimitive.Root {...restProps} />
