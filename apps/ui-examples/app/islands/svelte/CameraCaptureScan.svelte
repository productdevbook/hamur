<script lang="ts">
  import { onMount } from 'svelte'
  import type { CameraCaptureCode } from '@hamur/ui-core'
  import { CameraCapture } from '@hamur/ui-svelte/camera-capture'

  interface Detector {
    detect(source: HTMLVideoElement): Promise<CameraCaptureCode[]>
  }

  let detector = $state.raw<Detector>()
  let missing = $state(false)
  let codes = $state<string[]>([])
  onMount(() => {
    const Native = (window as { BarcodeDetector?: new () => Detector }).BarcodeDetector
    if (Native) detector = new Native()
    else missing = true
  })
  const type = (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (event.key !== 'Enter' || !event.currentTarget.value) return
    codes.push(event.currentTarget.value)
    event.currentTarget.value = ''
  }
</script>

<div class="camera-capture-demo">
  <CameraCapture.Root
    class="camera-capture"
    facingMode="environment"
    {detector}
    onDetect={(found: CameraCaptureCode[]) => codes.push(...found.map((each) => each.rawValue))}
  >
    <div class="camera-capture-frame">
      <CameraCapture.Video class="camera-capture-media" />
      <CameraCapture.ErrorMessage class="camera-capture-error" />
    </div>
    <div class="camera-capture-controls">
      <CameraCapture.StartTrigger class="button">Start scanning</CameraCapture.StartTrigger>
      <CameraCapture.StopTrigger class="button">Stop camera</CameraCapture.StopTrigger>
      <CameraCapture.DeviceSelect class="camera-capture-select" />
    </div>
  </CameraCapture.Root>
  {#if missing}
    <p class="camera-capture-hint">
      This browser has no BarcodeDetector. Pass a polyfill with the same detect method.
    </p>
  {/if}
  <input
    class="camera-capture-code-field"
    aria-label="Code"
    placeholder="Or type it here and press Enter"
    onkeydown={type}
  />
  <ul class="camera-capture-codes" aria-label="Codes">
    {#each codes as entry, index (index)}
      <li>{entry}</li>
    {/each}
  </ul>
</div>
