<script lang="ts">
  import VirtualizerPadding from './VirtualizerPadding.svelte'

  // The generated Root gives its `after` component the instance, id, options and rest props.
  const generated: Record<string, unknown> = $props()
  void generated
</script>

<VirtualizerPadding position="after" />
