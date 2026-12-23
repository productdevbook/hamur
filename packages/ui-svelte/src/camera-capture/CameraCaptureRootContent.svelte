<script lang="ts">
  import type { Snippet } from 'svelte'
  import CameraCaptureStatus from './parts/CameraCaptureStatus.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{@render children?.()}<CameraCaptureStatus />
