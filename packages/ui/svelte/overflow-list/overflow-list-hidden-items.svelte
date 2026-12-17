<script lang="ts">
  import {
    OverflowList as OverflowListPrimitive,
    type OverflowListHiddenItemsProps,
  } from '@hamur/ui-svelte/overflow-list'

  let restProps: OverflowListHiddenItemsProps = $props()
</script>

<OverflowListPrimitive.HiddenItems {...restProps} />
