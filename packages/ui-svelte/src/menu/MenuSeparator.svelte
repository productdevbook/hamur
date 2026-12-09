<script lang="ts">
  import SeparatorRoot from '../separator/parts/SeparatorRoot.svelte'
  import type { MenuSeparatorProps } from './types'

  /** A separator element accessible to screen readers. Renders a `<div>` element. */
  let { ref = $bindable(null), ...rest }: MenuSeparatorProps = $props()
</script>

<SeparatorRoot bind:ref {...rest} />
