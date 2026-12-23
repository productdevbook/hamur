<script lang="ts">
  import ComboboxSeparator from '../combobox/ComboboxSeparator.svelte'
  import TokenFieldPart from './TokenFieldPart.svelte'
  import type { TokenFieldSeparatorProps } from './types'

  let { ref = $bindable(null), ...rest }: TokenFieldSeparatorProps = $props()
</script>

<TokenFieldPart part={ComboboxSeparator} {...rest} bind:ref />
