<script lang="ts">
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldPortalProps,
  } from '@hamur/ui-svelte/token-field'

  let {
    ref = $bindable(null),
    ...restProps
  }: TokenFieldPortalProps = $props()
</script>

<TokenFieldPrimitive.Portal
  bind:ref
  data-slot="token-field-portal"
  {...restProps}
/>
