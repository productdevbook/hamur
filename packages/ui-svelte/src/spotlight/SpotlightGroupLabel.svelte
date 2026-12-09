<script lang="ts">
  import ComboboxGroupLabel from '../combobox/parts/ComboboxGroupLabel.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightGroupLabelProps } from './types'

  let { ref = $bindable(null), ...rest }: SpotlightGroupLabelProps = $props()
  useSpotlightCommand()
</script>

<ComboboxGroupLabel bind:ref {...rest} />
