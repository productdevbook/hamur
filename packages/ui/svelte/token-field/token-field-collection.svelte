<script lang="ts">
  import {
    TokenField as TokenFieldPrimitive,
    type TokenFieldCollectionProps,
  } from '@hamur/ui-svelte/token-field'

  let restProps: TokenFieldCollectionProps = $props()
</script>

<TokenFieldPrimitive.Collection {...restProps} />
