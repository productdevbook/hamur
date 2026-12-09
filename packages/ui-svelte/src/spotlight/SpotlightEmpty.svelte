<script lang="ts">
  import ComboboxEmpty from '../combobox/parts/ComboboxEmpty.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightEmptyProps } from './types'

  let { ref = $bindable(null), ...rest }: SpotlightEmptyProps = $props()
  useSpotlightCommand()
</script>

<ComboboxEmpty bind:ref {...rest} />
