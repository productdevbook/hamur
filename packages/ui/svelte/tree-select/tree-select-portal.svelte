<script lang="ts">
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectPortalProps,
  } from '@hamur/ui-svelte/tree-select'

  let {
    ref = $bindable(null),
    ...restProps
  }: TreeSelectPortalProps = $props()
</script>

<TreeSelectPrimitive.Portal
  bind:ref
  data-slot="tree-select-portal"
  {...restProps}
/>
