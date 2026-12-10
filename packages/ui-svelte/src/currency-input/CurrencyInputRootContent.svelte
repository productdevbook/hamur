<script lang="ts">
  import type { Snippet } from 'svelte'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { useCurrencyInputHiddenRef } from './currencyInputParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const hidden = useCurrencyInputHiddenRef()
</script>

{@render children?.()}<HiddenInput name="currency-input" slot="input" ref={hidden} />
