<script lang="ts">
  import ListSeparator from '../internals/ListSeparator.svelte'
  import type { ComboboxSeparatorProps } from './types'

  /** A visual separator between the items of a Combobox. Renders a `<div>`. */
  let { ref = $bindable(null), ...rest }: ComboboxSeparatorProps = $props()
</script>

<ListSeparator name="combobox" keyed {...rest} bind:ref />
