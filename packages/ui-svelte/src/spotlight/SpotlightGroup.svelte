<script lang="ts">
  import ComboboxGroup from '../combobox/parts/ComboboxGroup.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightGroupProps } from './types'

  let { ref = $bindable(null), ...rest }: SpotlightGroupProps = $props()
  useSpotlightCommand()
</script>

<ComboboxGroup bind:ref {...rest} />
