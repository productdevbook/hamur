<script lang="ts">
  import ComboboxCollection from '../combobox/ComboboxCollectionView.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightCollectionProps } from './types'

  let props: SpotlightCollectionProps = $props()
  useSpotlightCommand()
</script>

<ComboboxCollection {...props} />
