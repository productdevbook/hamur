<script lang="ts">
  import ListSeparator from '../internals/ListSeparator.svelte'
  import type { SelectSeparatorProps } from './types'

  /** A visual separator between the items of a Select. Renders a `<div>`. */
  let { ref = $bindable(null), ...rest }: SelectSeparatorProps = $props()
</script>

<ListSeparator name="select" {...rest} bind:ref />
