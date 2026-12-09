<script lang="ts">
  import { FloatingPanel } from '../../src/floating-panel'
  let { part = 'dragHandle' }: { part?: string } = $props()
</script>

{#if part === 'dragHandle'}
  <FloatingPanel.DragHandle>Orphan</FloatingPanel.DragHandle>
{:else if part === 'maximize'}
  <FloatingPanel.Maximize>Orphan</FloatingPanel.Maximize>
{:else}
  <FloatingPanel.Body>Orphan</FloatingPanel.Body>
{/if}
