<script lang="ts">
  import { Switch } from '../../src/switch'

  let { wrapInLabel = false, ...props }: { wrapInLabel?: boolean; [key: string]: unknown } =
    $props()
</script>

{#if wrapInLabel}
  <label>
    <Switch.Root {...props}><Switch.Thumb data-testid="thumb" /></Switch.Root>
  </label>
{:else}
  <Switch.Root {...props}><Switch.Thumb data-testid="thumb" /></Switch.Root>
{/if}
