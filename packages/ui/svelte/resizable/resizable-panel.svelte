<script lang="ts">
  import {
    Splitter as SplitterPrimitive,
    type SplitterPanelProps,
  } from '@hamur/ui-svelte/splitter'

  let { ref = $bindable(null), ...restProps }: SplitterPanelProps & { ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<SplitterPrimitive.Panel bind:ref data-slot="resizable-panel" {...restProps} />
