<script lang="ts">
  import type { Snippet } from 'svelte'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { usePhoneInputHiddenRef } from './phoneInputParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const hidden = usePhoneInputHiddenRef()
</script>

{@render children?.()}<HiddenInput name="combobox" slot="valueInput" ref={hidden} /><HiddenInput name="combobox" slot="countryInput" />
