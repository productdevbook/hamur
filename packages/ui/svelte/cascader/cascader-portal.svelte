<script lang="ts">
  import {
    Cascader as CascaderPrimitive,
    type CascaderPortalProps,
  } from '@hamur/ui-svelte/cascader'

  let {
    ref = $bindable(null),
    ...restProps
  }: CascaderPortalProps = $props()
</script>

<CascaderPrimitive.Portal
  bind:ref
  data-slot="cascader-portal"
  {...restProps}
/>
