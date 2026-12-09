<script lang="ts">
  import ComboboxInput from '../combobox/ComboboxInput.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightInputProps } from './types'

  let { ref = $bindable(null), ...rest }: SpotlightInputProps = $props()
  useSpotlightCommand()
</script>

<ComboboxInput bind:ref {...rest} />
