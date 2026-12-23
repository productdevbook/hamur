<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCameraCaptureDevices } from '@hamur/ui-dom/camera-capture'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('camera-capture')!
  const devices = useSelect(instance, (state) => state.devices)
  const labels = useSelect(instance, (_, options) => options.labels)
  const selected = useSelect(instance, (state) => state.activeDeviceId ?? state.deviceId)
  const options = $derived(
    getCameraCaptureDevices({ devices: devices.value } as never, { labels: labels.value } as never),
  )
</script>

{#if children}
  {@render children()}
{:else}
  {#each options as option (option.value)}
    <option value={option.value} selected={option.value === selected.value}>{option.label}</option>
  {/each}
{/if}
