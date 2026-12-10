<script lang="ts">
  import ComboboxList from '../combobox/parts/ComboboxList.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightListProps } from './types'

  let { ref = $bindable(null), ...rest }: SpotlightListProps = $props()
  useSpotlightCommand()
</script>

<ComboboxList bind:ref {...rest} />
