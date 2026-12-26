<script lang="ts">
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldRootProps,
  } from '@hamur/ui-svelte/token-field'

  let restProps: TokenFieldRootProps = $props()
</script>

<TokenFieldPrimitive.Root {...restProps} />
