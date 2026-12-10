<script lang="ts">
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectRootProps,
  } from '@hamur/ui-svelte/tree-select'

  // No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
  // `TreeSelectPortal` > `TreeSelectPositioner` > `TreeSelectPopup`, as the headless anatomy has it.
  let restProps: TreeSelectRootProps = $props()
</script>

<TreeSelectPrimitive.Root {...restProps} />
